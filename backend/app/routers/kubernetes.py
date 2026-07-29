from fastapi import APIRouter, Depends, HTTPException

from app.core.config import settings
from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.kubernetes import (
    ClusterOverview,
    DeploymentInfo,
    PodInfo,
    ScaleRequest,
    ServiceInfo,
)
from app.services.k8s_service import K8sUnavailableError, k8s_service

router = APIRouter(prefix="/api/v1/kubernetes", tags=["Kubernetes"])


def _namespace() -> str:
    return settings.KUBE_NAMESPACE


@router.get("/overview", response_model=ClusterOverview)
def cluster_overview(current_user: User = Depends(get_current_user)):
    try:
        return k8s_service.cluster_overview(_namespace())
    except K8sUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))


@router.get("/pods", response_model=list[PodInfo])
def list_pods(current_user: User = Depends(get_current_user)):
    try:
        return k8s_service.list_pods(_namespace())
    except K8sUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))


@router.delete("/pods/{pod_name}", status_code=204)
def delete_pod(pod_name: str, current_user: User = Depends(get_current_user)):
    try:
        k8s_service.delete_pod(_namespace(), pod_name)
    except K8sUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))


@router.get("/pods/{pod_name}/logs")
def pod_logs(pod_name: str, tail: int = 200, current_user: User = Depends(get_current_user)):
    try:
        logs = k8s_service.get_pod_logs(_namespace(), pod_name, tail_lines=tail)
        return {"pod": pod_name, "logs": logs}
    except K8sUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))


@router.get("/deployments", response_model=list[DeploymentInfo])
def list_k8s_deployments(current_user: User = Depends(get_current_user)):
    try:
        return k8s_service.list_deployments(_namespace())
    except K8sUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))


@router.post("/deployments/{name}/scale", response_model=dict)
def scale_k8s_deployment(name: str, payload: ScaleRequest, current_user: User = Depends(get_current_user)):
    try:
        k8s_service.scale_deployment(_namespace(), name, payload.replicas)
        return {"name": name, "replicas": payload.replicas}
    except K8sUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))


@router.post("/deployments/{name}/restart", response_model=dict)
def restart_k8s_deployment(name: str, current_user: User = Depends(get_current_user)):
    try:
        k8s_service.restart_deployment(_namespace(), name)
        return {"name": name, "restarted": True}
    except K8sUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))


@router.delete("/deployments/{name}", status_code=204)
def delete_k8s_deployment(name: str, current_user: User = Depends(get_current_user)):
    try:
        k8s_service.delete_deployment(_namespace(), name)
    except K8sUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))


@router.get("/services", response_model=list[ServiceInfo])
def list_k8s_services(current_user: User = Depends(get_current_user)):
    try:
        services = k8s_service.list_services(_namespace())
        node_ip = k8s_service.node_ip() or "localhost"
        for s in services:
            if s["type"] == "NodePort" and s["ports"]:
                node_port = s["ports"][0].split(":")[1].split("/")[0]
                s["external_url"] = f"http://{node_ip}:{node_port}"
        return services
    except K8sUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
