import re
import shutil
import uuid
import zipfile
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.enums import ProjectSourceType
from app.models.project import Project
from app.models.user import User
from app.schemas.project import ProjectCreate, ProjectDetailOut, ProjectOut
from app.services.app_detector import detect_framework, generate_dockerfile
from app.services.github_service import clone_repository

router = APIRouter(prefix="/api/v1/projects", tags=["Projects"])


def _slugify(name: str, owner_id: uuid.UUID) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return f"{base}-{str(owner_id)[:8]}"


def _workspace_dir(slug: str) -> Path:
    return Path(settings.UPLOAD_DIR) / slug


@router.post("", response_model=ProjectDetailOut, status_code=status.HTTP_201_CREATED)
async def create_project(
    name: str = Form(...),
    description: str | None = Form(None),
    source_type: ProjectSourceType = Form(...),
    github_repo_url: str | None = Form(None),
    github_branch: str = Form("main"),
    file: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    payload = ProjectCreate(
        name=name,
        description=description,
        source_type=source_type,
        github_repo_url=github_repo_url,
        github_branch=github_branch,
    )

    slug = _slugify(payload.name, current_user.id)
    if db.query(Project).filter(Project.slug == slug).first():
        slug = f"{slug}-{uuid.uuid4().hex[:6]}"

    workspace = _workspace_dir(slug)
    workspace.mkdir(parents=True, exist_ok=True)

    if payload.source_type == ProjectSourceType.ZIP_UPLOAD:
        if file is None:
            raise HTTPException(status_code=422, detail="A ZIP file is required when source_type is 'zip_upload'")
        if not file.filename.lower().endswith(".zip"):
            raise HTTPException(status_code=422, detail="Only .zip archives are supported")

        zip_path = workspace / "source.zip"
        content = await file.read()
        max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
        if len(content) > max_bytes:
            raise HTTPException(status_code=413, detail=f"File exceeds the {settings.MAX_UPLOAD_SIZE_MB}MB limit")
        zip_path.write_bytes(content)

        try:
            with zipfile.ZipFile(zip_path) as zf:
                zf.extractall(workspace)
        except zipfile.BadZipFile:
            raise HTTPException(status_code=422, detail="Uploaded file is not a valid ZIP archive")
        zip_path.unlink(missing_ok=True)

        # If the zip contained a single top-level folder, flatten it.
        entries = [p for p in workspace.iterdir()]
        if len(entries) == 1 and entries[0].is_dir():
            for item in entries[0].iterdir():
                shutil.move(str(item), str(workspace / item.name))
            entries[0].rmdir()

    else:  # GitHub
        try:
            clone_repository(payload.github_repo_url, payload.github_branch, str(workspace), current_user.github_access_token)
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(status_code=422, detail=f"Could not clone repository: {exc}")

    framework, port = detect_framework(str(workspace))
    dockerfile = generate_dockerfile(framework, port)

    project = Project(
        owner_id=current_user.id,
        name=payload.name,
        slug=slug,
        description=payload.description,
        source_type=payload.source_type,
        github_repo_url=payload.github_repo_url,
        github_branch=payload.github_branch,
        source_path=str(workspace),
        detected_framework=framework,
        detected_port=port,
        dockerfile_content=dockerfile,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.get("", response_model=list[ProjectOut])
def list_projects(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    query = db.query(Project)
    if current_user.role.value != "admin":
        query = query.filter(Project.owner_id == current_user.id)
    return query.order_by(Project.created_at.desc()).all()


@router.get("/{project_id}", response_model=ProjectDetailOut)
def get_project(project_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    project = _get_owned_project(db, project_id, current_user)
    return project


@router.put("/{project_id}/dockerfile", response_model=ProjectDetailOut)
def update_dockerfile(project_id: uuid.UUID, dockerfile_content: str = Form(...), db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Allow power users to hand-edit the auto-generated Dockerfile before deploying."""
    project = _get_owned_project(db, project_id, current_user)
    project.dockerfile_content = dockerfile_content
    db.commit()
    db.refresh(project)
    return project


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(project_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    project = _get_owned_project(db, project_id, current_user)
    if project.source_path and Path(project.source_path).exists():
        shutil.rmtree(project.source_path, ignore_errors=True)
    db.delete(project)
    db.commit()


def _get_owned_project(db: Session, project_id: uuid.UUID, current_user: User) -> Project:
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    if current_user.role.value != "admin" and project.owner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not own this project")
    return project
