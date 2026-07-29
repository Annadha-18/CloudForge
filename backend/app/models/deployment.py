import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import DeploymentStatus


class Deployment(Base):
    __tablename__ = "deployments"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"))

    version: Mapped[int] = mapped_column(Integer, default=1)
    status: Mapped[DeploymentStatus] = mapped_column(Enum(DeploymentStatus), default=DeploymentStatus.PENDING)

    image_name: Mapped[str | None] = mapped_column(String(300), nullable=True)
    image_tag: Mapped[str | None] = mapped_column(String(120), nullable=True)

    k8s_namespace: Mapped[str | None] = mapped_column(String(120), nullable=True)
    k8s_deployment_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    k8s_service_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    replicas: Mapped[int] = mapped_column(Integer, default=1)
    exposed_port: Mapped[int] = mapped_column(Integer, default=80)
    node_port: Mapped[int | None] = mapped_column(Integer, nullable=True)
    live_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)

    project = relationship("Project", back_populates="deployments")
    logs = relationship("DeploymentLog", back_populates="deployment", cascade="all, delete-orphan", order_by="DeploymentLog.created_at")


class DeploymentLog(Base):
    __tablename__ = "deployment_logs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    deployment_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("deployments.id", ondelete="CASCADE"))
    stage: Mapped[str] = mapped_column(String(50))  # build | push | deploy | runtime
    message: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)

    deployment = relationship("Deployment", back_populates="logs")
