from collections import Counter
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.deployment import Deployment
from app.models.enums import DeploymentStatus
from app.models.project import Project
from app.models.user import User
from app.schemas.notification import AnalyticsSummary

router = APIRouter(prefix="/api/v1/analytics", tags=["Analytics"])


@router.get("/summary", response_model=AnalyticsSummary)
def summary(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    project_query = db.query(Project)
    deployment_query = db.query(Deployment).join(Project)
    if current_user.role.value != "admin":
        project_query = project_query.filter(Project.owner_id == current_user.id)
        deployment_query = deployment_query.filter(Project.owner_id == current_user.id)

    projects = project_query.all()
    deployments = deployment_query.all()

    running = sum(1 for d in deployments if d.status == DeploymentStatus.RUNNING)
    failed = sum(1 for d in deployments if d.status == DeploymentStatus.FAILED)

    since = datetime.now(timezone.utc) - timedelta(days=7)
    last_7_days = []
    for i in range(7):
        day = (since + timedelta(days=i)).date()
        count = sum(1 for d in deployments if d.created_at.date() == day)
        last_7_days.append({"date": day.isoformat(), "count": count})

    framework_counts = Counter(p.detected_framework.value for p in projects)
    framework_breakdown = [{"framework": k, "count": v} for k, v in framework_counts.items()]

    return AnalyticsSummary(
        total_projects=len(projects),
        total_deployments=len(deployments),
        running_deployments=running,
        failed_deployments=failed,
        deployments_last_7_days=last_7_days,
        framework_breakdown=framework_breakdown,
    )
