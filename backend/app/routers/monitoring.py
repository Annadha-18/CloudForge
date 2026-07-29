from fastapi import APIRouter, Depends

from app.core.config import settings
from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.kubernetes import ResourceUsagePoint
from app.services.k8s_service import K8sUnavailableError, k8s_service
from app.services.monitoring_service import get_cluster_resource_usage

router = APIRouter(prefix="/api/v1/monitoring", tags=["Monitoring"])


@router.get("/usage", response_model=ResourceUsagePoint)
async def resource_usage(current_user: User = Depends(get_current_user)):
    data = await get_cluster_resource_usage(settings.KUBE_NAMESPACE)
    data.pop("source", None)
    return data


@router.get("/health")
def health_check(current_user: User = Depends(get_current_user)):
    checks = {"api": "healthy", "database": "healthy", "kubernetes": "unknown", "docker": "unknown"}
    try:
        k8s_service.cluster_overview(settings.KUBE_NAMESPACE)
        checks["kubernetes"] = "healthy"
    except K8sUnavailableError:
        checks["kubernetes"] = "unreachable"

    try:
        from app.services.docker_service import docker_service

        docker_service.client.ping()
        checks["docker"] = "healthy"
    except Exception:  # noqa: BLE001
        checks["docker"] = "unreachable"

    overall = "healthy" if all(v in ("healthy",) for v in checks.values()) else "degraded"
    return {"status": overall, "checks": checks}
