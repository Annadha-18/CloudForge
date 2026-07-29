import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import SessionLocal, get_db
from app.core.dependencies import get_current_user
from app.models.deployment import Deployment
from app.models.enums import DeploymentStatus
from app.models.project import Project
from app.models.user import User
from app.routers.projects import _get_owned_project
from app.schemas.deployment import (
    DeploymentCreate,
    DeploymentDetailOut,
    DeploymentOut,
    DeploymentScaleRequest,
)
from app.services.k8s_service import k8s_service
from app.services.pipeline_service import run_deployment_pipeline

router = APIRouter(prefix="/api/v1", tags=["Deployments"])


@router.post("/projects/{project_id}/deployments", response_model=DeploymentOut, status_code=status.HTTP_202_ACCEPTED)
def create_deployment(
    project_id: uuid.UUID,
    payload: DeploymentCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = _get_owned_project(db, project_id, current_user)
    last_version = (
        db.query(Deployment).filter(Deployment.project_id == project.id).order_by(Deployment.version.desc()).first()
    )
    version = (last_version.version + 1) if last_version else 1

    deployment = Deployment(
        project_id=project.id,
        version=version,
        status=DeploymentStatus.PENDING,
        replicas=payload.replicas,
    )
    db.add(deployment)
    db.commit()
    db.refresh(deployment)

    background_tasks.add_task(run_deployment_pipeline, deployment.id, SessionLocal)
    return deployment


@router.get("/projects/{project_id}/deployments", response_model=list[DeploymentOut])
def list_deployments(project_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    project = _get_owned_project(db, project_id, current_user)
    return (
        db.query(Deployment)
        .filter(Deployment.project_id == project.id)
        .order_by(Deployment.created_at.desc())
        .all()
    )


@router.get("/deployments/{deployment_id}", response_model=DeploymentDetailOut)
def get_deployment(deployment_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    deployment = _get_owned_deployment(db, deployment_id, current_user)
    return deployment


@router.get("/deployments/{deployment_id}/logs", response_model=list[dict])
def get_deployment_logs(deployment_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    deployment = _get_owned_deployment(db, deployment_id, current_user)
    return [{"stage": l.stage, "message": l.message, "created_at": l.created_at.isoformat()} for l in deployment.logs]


@router.post("/deployments/{deployment_id}/scale", response_model=DeploymentOut)
def scale_deployment(deployment_id: uuid.UUID, payload: DeploymentScaleRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    deployment = _get_owned_deployment(db, deployment_id, current_user)
    if not deployment.k8s_deployment_name:
        raise HTTPException(status_code=400, detail="Deployment has not been provisioned in Kubernetes yet")
    k8s_service.scale_deployment(deployment.k8s_namespace, deployment.k8s_deployment_name, payload.replicas)
    deployment.replicas = payload.replicas
    db.commit()
    db.refresh(deployment)
    return deployment


@router.post("/deployments/{deployment_id}/restart", response_model=DeploymentOut)
def restart_deployment(deployment_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    deployment = _get_owned_deployment(db, deployment_id, current_user)
    if not deployment.k8s_deployment_name:
        raise HTTPException(status_code=400, detail="Deployment has not been provisioned in Kubernetes yet")
    k8s_service.restart_deployment(deployment.k8s_namespace, deployment.k8s_deployment_name)
    return deployment


@router.delete("/deployments/{deployment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_deployment(deployment_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    deployment = _get_owned_deployment(db, deployment_id, current_user)
    if deployment.k8s_deployment_name:
        k8s_service.delete_deployment(deployment.k8s_namespace, deployment.k8s_deployment_name)
    if deployment.k8s_service_name:
        k8s_service.delete_service(deployment.k8s_namespace, deployment.k8s_service_name)
    deployment.status = DeploymentStatus.STOPPED
    db.commit()


def _get_owned_deployment(db: Session, deployment_id: uuid.UUID, current_user: User) -> Deployment:
    deployment = db.query(Deployment).filter(Deployment.id == deployment_id).first()
    if not deployment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deployment not found")
    project = db.query(Project).filter(Project.id == deployment.project_id).first()
    if current_user.role.value != "admin" and project.owner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not own this deployment")
    return deployment
