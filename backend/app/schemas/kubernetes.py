from pydantic import BaseModel


class PodInfo(BaseModel):
    name: str
    status: str
    ready: str
    restarts: int
    node: str | None = None
    cpu: str | None = None
    memory: str | None = None
    age: str | None = None


class DeploymentInfo(BaseModel):
    name: str
    namespace: str
    replicas_desired: int
    replicas_available: int
    replicas_ready: int
    image: str | None = None


class ServiceInfo(BaseModel):
    name: str
    namespace: str
    type: str
    cluster_ip: str | None = None
    ports: list[str] = []
    external_url: str | None = None


class ClusterOverview(BaseModel):
    nodes: int
    total_pods: int
    running_pods: int
    total_deployments: int
    total_services: int
    namespace: str


class ScaleRequest(BaseModel):
    replicas: int


class ResourceUsagePoint(BaseModel):
    timestamp: str
    cpu_percent: float
    memory_percent: float
    network_in_kbps: float
    network_out_kbps: float
    storage_percent: float
