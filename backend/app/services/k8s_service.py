"""
Thin wrapper around the official `kubernetes` Python client.

Talks to whatever cluster is active in the local kubeconfig (Minikube/Kind in
dev, any managed cluster — EKS/AKS/GKE — in prod). Every method degrades
gracefully and raises `K8sUnavailableError` if no cluster is reachable, so the
rest of the API can still serve DB-backed data even if the cluster is down.
"""
import logging
from datetime import datetime, timezone

from kubernetes import client, config
from kubernetes.client.rest import ApiException

from app.core.config import settings

logger = logging.getLogger("cloudforge.k8s")


class K8sUnavailableError(Exception):
    pass


class K8sService:
    def __init__(self):
        self._loaded = False
        self.core: client.CoreV1Api | None = None
        self.apps: client.AppsV1Api | None = None
        self.autoscaling: client.AutoscalingV1Api | None = None

    def _ensure_loaded(self):
        if self._loaded:
            return
        try:
            try:
                config.load_incluster_config()
            except config.ConfigException:
                config.load_kube_config(config_file=settings.KUBE_CONFIG_PATH, context=settings.KUBE_CONTEXT)
            self.core = client.CoreV1Api()
            self.apps = client.AppsV1Api()
            self.autoscaling = client.AutoscalingV1Api()
            self._loaded = True
        except Exception as exc:  # noqa: BLE001
            raise K8sUnavailableError(f"Could not load kube config: {exc}") from exc

    def ensure_namespace(self, namespace: str) -> None:
        self._ensure_loaded()
        try:
            self.core.read_namespace(namespace)
        except ApiException as exc:
            if exc.status == 404:
                self.core.create_namespace(client.V1Namespace(metadata=client.V1ObjectMeta(name=namespace)))
            else:
                raise

    # ---- Deploy ----
    def create_or_update_deployment(self, namespace: str, name: str, image: str, container_port: int, replicas: int, env: dict[str, str] | None = None) -> None:
        self._ensure_loaded()
        env_vars = [client.V1EnvVar(name=k, value=v) for k, v in (env or {}).items()]
        container = client.V1Container(
            name=name,
            image=image,
            ports=[client.V1ContainerPort(container_port=container_port)],
            env=env_vars,
            resources=client.V1ResourceRequirements(
                requests={"cpu": "100m", "memory": "128Mi"},
                limits={"cpu": "500m", "memory": "512Mi"},
            ),
            readiness_probe=client.V1Probe(
                tcp_socket=client.V1TCPSocketAction(port=container_port),
                initial_delay_seconds=5,
                period_seconds=10,
            ),
            liveness_probe=client.V1Probe(
                tcp_socket=client.V1TCPSocketAction(port=container_port),
                initial_delay_seconds=10,
                period_seconds=20,
            ),
        )
        template = client.V1PodTemplateSpec(
            metadata=client.V1ObjectMeta(labels={"app": name, "managed-by": "cloudforge"}),
            spec=client.V1PodSpec(containers=[container]),
        )
        spec = client.V1DeploymentSpec(
            replicas=replicas,
            selector=client.V1LabelSelector(match_labels={"app": name}),
            template=template,
        )
        body = client.V1Deployment(
            metadata=client.V1ObjectMeta(name=name, labels={"app": name, "managed-by": "cloudforge"}),
            spec=spec,
        )
        try:
            self.apps.read_namespaced_deployment(name, namespace)
            self.apps.replace_namespaced_deployment(name, namespace, body)
        except ApiException as exc:
            if exc.status == 404:
                self.apps.create_namespaced_deployment(namespace, body)
            else:
                raise

    def create_or_update_service(self, namespace: str, name: str, target_name: str, port: int, target_port: int, service_type: str = "NodePort") -> client.V1Service:
        self._ensure_loaded()
        body = client.V1Service(
            metadata=client.V1ObjectMeta(name=name, labels={"app": target_name, "managed-by": "cloudforge"}),
            spec=client.V1ServiceSpec(
                selector={"app": target_name},
                ports=[client.V1ServicePort(port=port, target_port=target_port, protocol="TCP")],
                type=service_type,
            ),
        )
        try:
            existing = self.core.read_namespaced_service(name, namespace)
            body.spec.cluster_ip = existing.spec.cluster_ip
            return self.core.replace_namespaced_service(name, namespace, body)
        except ApiException as exc:
            if exc.status == 404:
                return self.core.create_namespaced_service(namespace, body)
            raise

    # ---- Manage ----
    def scale_deployment(self, namespace: str, name: str, replicas: int) -> None:
        self._ensure_loaded()
        self.apps.patch_namespaced_deployment_scale(name, namespace, {"spec": {"replicas": replicas}})

    def restart_deployment(self, namespace: str, name: str) -> None:
        self._ensure_loaded()
        patch = {
            "spec": {
                "template": {
                    "metadata": {
                        "annotations": {"cloudforge.io/restartedAt": datetime.now(timezone.utc).isoformat()}
                    }
                }
            }
        }
        self.apps.patch_namespaced_deployment(name, namespace, patch)

    def delete_deployment(self, namespace: str, name: str) -> None:
        self._ensure_loaded()
        try:
            self.apps.delete_namespaced_deployment(name, namespace)
        except ApiException as exc:
            if exc.status != 404:
                raise

    def delete_service(self, namespace: str, name: str) -> None:
        self._ensure_loaded()
        try:
            self.core.delete_namespaced_service(name, namespace)
        except ApiException as exc:
            if exc.status != 404:
                raise

    # ---- Read ----
    def list_pods(self, namespace: str, label_selector: str | None = None) -> list[dict]:
        self._ensure_loaded()
        pods = self.core.list_namespaced_pod(namespace, label_selector=label_selector or "")
        result = []
        for pod in pods.items:
            statuses = pod.status.container_statuses or []
            ready = sum(1 for s in statuses if s.ready)
            restarts = sum(s.restart_count for s in statuses)
            result.append({
                "name": pod.metadata.name,
                "status": pod.status.phase,
                "ready": f"{ready}/{len(statuses)}",
                "restarts": restarts,
                "node": pod.spec.node_name,
                "age": pod.metadata.creation_timestamp.isoformat() if pod.metadata.creation_timestamp else None,
            })
        return result

    def list_deployments(self, namespace: str) -> list[dict]:
        self._ensure_loaded()
        deployments = self.apps.list_namespaced_deployment(namespace)
        result = []
        for d in deployments.items:
            image = d.spec.template.spec.containers[0].image if d.spec.template.spec.containers else None
            result.append({
                "name": d.metadata.name,
                "namespace": namespace,
                "replicas_desired": d.spec.replicas or 0,
                "replicas_available": d.status.available_replicas or 0,
                "replicas_ready": d.status.ready_replicas or 0,
                "image": image,
            })
        return result

    def list_services(self, namespace: str) -> list[dict]:
        self._ensure_loaded()
        services = self.core.list_namespaced_service(namespace)
        result = []
        for s in services.items:
            ports = [f"{p.port}:{p.target_port}/{p.protocol}" for p in (s.spec.ports or [])]
            result.append({
                "name": s.metadata.name,
                "namespace": namespace,
                "type": s.spec.type,
                "cluster_ip": s.spec.cluster_ip,
                "ports": ports,
            })
        return result

    def delete_pod(self, namespace: str, name: str) -> None:
        self._ensure_loaded()
        self.core.delete_namespaced_pod(name, namespace)

    def get_pod_logs(self, namespace: str, pod_name: str, tail_lines: int = 200) -> str:
        self._ensure_loaded()
        return self.core.read_namespaced_pod_log(pod_name, namespace, tail_lines=tail_lines)

    def cluster_overview(self, namespace: str) -> dict:
        self._ensure_loaded()
        nodes = self.core.list_node()
        pods = self.core.list_namespaced_pod(namespace)
        deployments = self.apps.list_namespaced_deployment(namespace)
        services = self.core.list_namespaced_service(namespace)
        running = sum(1 for p in pods.items if p.status.phase == "Running")
        return {
            "nodes": len(nodes.items),
            "total_pods": len(pods.items),
            "running_pods": running,
            "total_deployments": len(deployments.items),
            "total_services": len(services.items),
            "namespace": namespace,
        }

    def node_ip(self) -> str | None:
        """Return the first node's internal/external IP — used to build NodePort URLs."""
        self._ensure_loaded()
        nodes = self.core.list_node()
        if not nodes.items:
            return None
        addresses = nodes.items[0].status.addresses or []
        for preferred in ("ExternalIP", "InternalIP", "Hostname"):
            for addr in addresses:
                if addr.type == preferred:
                    return addr.address
        return None


k8s_service = K8sService()
