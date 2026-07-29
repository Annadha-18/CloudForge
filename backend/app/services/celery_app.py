"""
Optional Celery worker setup for running deployment pipelines out-of-process.

BackgroundTasks (used by default in app/routers/deployments.py) are fine for a
single-instance demo/deployment. For a horizontally-scaled production setup,
swap `background_tasks.add_task(...)` for `run_pipeline_task.delay(...)` and
run `celery -A app.services.celery_app worker --loglevel=info` alongside the
API so builds don't block API replicas.
"""
from celery import Celery

from app.core.config import settings
from app.core.database import SessionLocal
from app.services.pipeline_service import run_deployment_pipeline

celery_app = Celery("cloudforge", broker=settings.REDIS_URL, backend=settings.REDIS_URL)
celery_app.conf.update(task_track_started=True, worker_max_tasks_per_child=20)


@celery_app.task(name="cloudforge.run_deployment_pipeline")
def run_pipeline_task(deployment_id: str) -> None:
    run_deployment_pipeline(deployment_id, SessionLocal)
