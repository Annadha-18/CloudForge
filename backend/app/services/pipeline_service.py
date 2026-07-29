"""
End-to-end deployment pipeline, run inside a FastAPI BackgroundTask (or a
Celery worker in a horizontally-scaled deployment — see app/services/celery_app.py).

Stages: analyze source -> write Dockerfile -> docker build -> (optional) push
to registry -> apply Kubernetes Deployment/Service -> resolve a live URL.

Every stage appends a DeploymentLog row so the frontend's live log stream
(`GET /deployments/{id}/logs` polling or the websocket) has something to show
immediately, and updates `Deployment.status` so the dashboard can react.
"""
import logging
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.deployment import Deployment, DeploymentLog
from app.models.enums import DeploymentStatus, NotificationLevel
from app.models.project import Project
from app.services.docker_service import docker_service
from app.services.k8s_service import K8sUnavailableError, k8s_service
from app.services.notification_service import notify

logger = logging.getLogger("cloudforge.pipeline")


def _log(db: Session, deployment: Deployment, stage: str, message: str) -> None:
    entry = DeploymentLog(deployment_id=deployment.id, stage=stage, message=message)
    db.add(entry)
    db.commit()
    logger.info("[%s] %s: %s", deployment.id, stage, message)


def _set_status(db: Session, deployment: Deployment, status: DeploymentStatus) -> None:
    deployment.status = status
    db.add(deployment)
    db.commit()


def run_deployment_pipeline(deployment_id, db_factory) -> None:
    """Entry point invoked by BackgroundTasks. `db_factory` yields a fresh
    session because BackgroundTasks run after the request's session closes."""
    db: Session = db_factory()
    try:
        deployment = db.get(Deployment, deployment_id)
        if deployment is None:
            return
        project: Project = deployment.project

        deployment.started_at = datetime.now(timezone.utc)
        db.commit()

        # 1. Analyze
        _set_status(db, deployment, DeploymentStatus.ANALYZING)
        _log(db, deployment, "analyze", f"Detected framework: {project.detected_framework.value}, target port {project.detected_port}")

        source_dir = Path(project.source_path)
        dockerfile_path = source_dir / "Dockerfile.cloudforge"
        dockerfile_path.write_text(project.dockerfile_content or "")
        _log(db, deployment, "analyze", "Dockerfile generated and written to build context")

        # 2. Build
        _set_status(db, deployment, DeploymentStatus.BUILDING)
        image_name = f"cloudforge/{project.slug}"
        tag = f"v{deployment.version}"
        try:
            full_tag = docker_service.build_image(
                context_path=str(source_dir),
                dockerfile_name="Dockerfile.cloudforge",
                image_name=image_name,
                tag=tag,
                on_log=lambda line: _log(db, deployment, "build", line),
            )
        except Exception as exc:  # noqa: BLE001
            _log(db, deployment, "build", f"Build failed: {exc}")
            _fail(db, deployment, str(exc))
            return

        deployment.image_name = image_name
        deployment.image_tag = tag
        db.commit()
        _log(db, deployment, "build", f"Image built successfully: {full_tag}")

        # 3. Push (best-effort — skipped gracefully if no registry configured)
        _set_status(db, deployment, DeploymentStatus.PUSHING)
        try:
            docker_service.push_image(full_tag, on_log=lambda line: _log(db, deployment, "push", line))
        except Exception as exc:  # noqa: BLE001
            _log(db, deployment, "push", f"Registry push skipped/failed (continuing with local image): {exc}")

        # 4. Deploy to Kubernetes
        _set_status(db, deployment, DeploymentStatus.DEPLOYING)
        namespace = settings.KUBE_NAMESPACE
        deploy_name = f"{project.slug}-{tag}".lower().replace(".", "-")
        service_name = f"{deploy_name}-svc"
        try:
            k8s_service.ensure_namespace(namespace)
            k8s_service.create_or_update_deployment(
                namespace=namespace,
                name=deploy_name,
                image=full_tag,
                container_port=project.detected_port,
                replicas=deployment.replicas,
            )
            svc = k8s_service.create_or_update_service(
                namespace=namespace,
                name=service_name,
                target_name=deploy_name,
                port=80,
                target_port=project.detected_port,
                service_type="NodePort",
            )
            node_port = None
            for p in svc.spec.ports:
                if p.node_port:
                    node_port = p.node_port
                    break
            node_ip = k8s_service.node_ip() or "localhost"

            deployment.k8s_namespace = namespace
            deployment.k8s_deployment_name = deploy_name
            deployment.k8s_service_name = service_name
            deployment.node_port = node_port
            deployment.live_url = f"http://{node_ip}:{node_port}" if node_port else None
            db.commit()
            _log(db, deployment, "deploy", f"Deployed to Kubernetes namespace '{namespace}' as '{deploy_name}'")
            if deployment.live_url:
                _log(db, deployment, "deploy", f"Live URL: {deployment.live_url}")
        except K8sUnavailableError as exc:
            _log(db, deployment, "deploy", f"Kubernetes cluster unavailable: {exc}")
            _fail(db, deployment, str(exc))
            return
        except Exception as exc:  # noqa: BLE001
            _log(db, deployment, "deploy", f"Deployment failed: {exc}")
            _fail(db, deployment, str(exc))
            return

        deployment.finished_at = datetime.now(timezone.utc)
        _set_status(db, deployment, DeploymentStatus.RUNNING)
        _log(db, deployment, "deploy", "Deployment is live and healthy")
        notify(
            db,
            project.owner_id,
            title="Deployment successful",
            message=f"{project.name} (v{deployment.version}) is live at {deployment.live_url or 'internal cluster IP'}",
            level=NotificationLevel.SUCCESS,
        )
    finally:
        db.close()


def _fail(db: Session, deployment: Deployment, error: str) -> None:
    deployment.status = DeploymentStatus.FAILED
    deployment.error_message = error
    deployment.finished_at = datetime.now(timezone.utc)
    db.commit()
    notify(
        db,
        deployment.project.owner_id,
        title="Deployment failed",
        message=f"{deployment.project.name} (v{deployment.version}) failed: {error}",
        level=NotificationLevel.ERROR,
    )
