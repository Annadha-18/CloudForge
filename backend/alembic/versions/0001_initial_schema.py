"""initial schema

Revision ID: 0001
Revises:
Create Date: 2026-01-01 00:00:00

"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

user_role_enum = postgresql.ENUM("admin", "user", name="userrole")
source_type_enum = postgresql.ENUM("zip_upload", "github", name="projectsourcetype")
framework_enum = postgresql.ENUM(
    "react", "nextjs", "vue", "angular", "static_html", "node", "express",
    "python", "flask", "fastapi", "django", "unknown", name="appframework",
)
deployment_status_enum = postgresql.ENUM(
    "pending", "analyzing", "building", "pushing", "deploying", "running", "failed", "stopped",
    name="deploymentstatus",
)
notification_level_enum = postgresql.ENUM("info", "success", "warning", "error", name="notificationlevel")


def upgrade() -> None:
    bind = op.get_bind()
    user_role_enum.create(bind, checkfirst=True)
    source_type_enum.create(bind, checkfirst=True)
    framework_enum.create(bind, checkfirst=True)
    deployment_status_enum.create(bind, checkfirst=True)
    notification_level_enum.create(bind, checkfirst=True)

    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("full_name", sa.String(120), nullable=False),
        sa.Column("email", sa.String(255), nullable=False, unique=True),
        sa.Column("hashed_password", sa.String(255), nullable=False),
        sa.Column("role", user_role_enum, nullable=False, server_default="user"),
        sa.Column("is_active", sa.Boolean, server_default=sa.true()),
        sa.Column("avatar_url", sa.String(500), nullable=True),
        sa.Column("github_access_token", sa.String(500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_users_email", "users", ["email"])

    op.create_table(
        "projects",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE")),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("slug", sa.String(140), nullable=False, unique=True),
        sa.Column("description", sa.Text, nullable=True),
        sa.Column("source_type", source_type_enum, nullable=False),
        sa.Column("github_repo_url", sa.String(500), nullable=True),
        sa.Column("github_branch", sa.String(120), server_default="main"),
        sa.Column("source_path", sa.String(500), nullable=True),
        sa.Column("detected_framework", framework_enum, server_default="unknown"),
        sa.Column("detected_port", sa.Integer, server_default="3000"),
        sa.Column("dockerfile_content", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_projects_slug", "projects", ["slug"])

    op.create_table(
        "deployments",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("project_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("projects.id", ondelete="CASCADE")),
        sa.Column("version", sa.Integer, server_default="1"),
        sa.Column("status", deployment_status_enum, server_default="pending"),
        sa.Column("image_name", sa.String(300), nullable=True),
        sa.Column("image_tag", sa.String(120), nullable=True),
        sa.Column("k8s_namespace", sa.String(120), nullable=True),
        sa.Column("k8s_deployment_name", sa.String(120), nullable=True),
        sa.Column("k8s_service_name", sa.String(120), nullable=True),
        sa.Column("replicas", sa.Integer, server_default="1"),
        sa.Column("exposed_port", sa.Integer, server_default="80"),
        sa.Column("node_port", sa.Integer, nullable=True),
        sa.Column("live_url", sa.String(500), nullable=True),
        sa.Column("error_message", sa.Text, nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    op.create_table(
        "deployment_logs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("deployment_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("deployments.id", ondelete="CASCADE")),
        sa.Column("stage", sa.String(50)),
        sa.Column("message", sa.Text),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    op.create_table(
        "notifications",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE")),
        sa.Column("title", sa.String(200)),
        sa.Column("message", sa.Text),
        sa.Column("level", notification_level_enum, server_default="info"),
        sa.Column("is_read", sa.Boolean, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table("notifications")
    op.drop_table("deployment_logs")
    op.drop_table("deployments")
    op.drop_table("projects")
    op.drop_table("users")

    bind = op.get_bind()
    notification_level_enum.drop(bind, checkfirst=True)
    deployment_status_enum.drop(bind, checkfirst=True)
    framework_enum.drop(bind, checkfirst=True)
    source_type_enum.drop(bind, checkfirst=True)
    user_role_enum.drop(bind, checkfirst=True)
