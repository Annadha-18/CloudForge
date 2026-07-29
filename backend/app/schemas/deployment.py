import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import DeploymentStatus


class DeploymentCreate(BaseModel):
    replicas: int = Field(default=1, ge=1, le=10)


class DeploymentScaleRequest(BaseModel):
    replicas: int = Field(ge=0, le=10)


class DeploymentLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    stage: str
    message: str
    created_at: datetime


class DeploymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    project_id: uuid.UUID
    version: int
    status: DeploymentStatus
    image_name: str | None
    image_tag: str | None
    k8s_deployment_name: str | None
    k8s_service_name: str | None
    replicas: int
    exposed_port: int
    node_port: int | None
    live_url: str | None
    error_message: str | None
    started_at: datetime | None
    finished_at: datetime | None
    created_at: datetime


class DeploymentDetailOut(DeploymentOut):
    logs: list[DeploymentLogOut] = []
