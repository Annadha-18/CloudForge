import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import AppFramework, ProjectSourceType


class ProjectCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str | None = None
    source_type: ProjectSourceType
    github_repo_url: str | None = None
    github_branch: str = "main"

    @field_validator("github_repo_url")
    @classmethod
    def validate_repo_url(cls, value, info):
        source_type = info.data.get("source_type")
        if source_type == ProjectSourceType.GITHUB and not value:
            raise ValueError("github_repo_url is required when source_type is 'github'")
        return value


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: str
    description: str | None
    source_type: ProjectSourceType
    github_repo_url: str | None
    github_branch: str
    detected_framework: AppFramework
    detected_port: int
    created_at: datetime
    updated_at: datetime


class ProjectDetailOut(ProjectOut):
    dockerfile_content: str | None = None


class DockerfilePreview(BaseModel):
    detected_framework: AppFramework
    detected_port: int
    dockerfile_content: str
