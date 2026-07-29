import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.enums import NotificationLevel


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    message: str
    level: NotificationLevel
    is_read: bool
    created_at: datetime


class AnalyticsSummary(BaseModel):
    total_projects: int
    total_deployments: int
    running_deployments: int
    failed_deployments: int
    deployments_last_7_days: list[dict]
    framework_breakdown: list[dict]
