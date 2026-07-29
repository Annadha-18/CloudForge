import os
import sys
from pathlib import Path

os.environ.setdefault("DATABASE_URL", "sqlite:///./test.db")
os.environ.setdefault("SECRET_KEY", "test-secret")

sys.path.append(str(Path(__file__).resolve().parents[1]))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from app.core.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models.enums import AppFramework  # noqa: E402
from app.services.app_detector import detect_framework, generate_dockerfile  # noqa: E402

engine = create_engine("sqlite:///./test.db", connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base.metadata.create_all(bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)


def test_health_check():
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "healthy"


def test_register_and_login():
    resp = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Test Admin", "email": "admin@cloudforge.dev", "password": "SuperSecret123"},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["user"]["role"] == "admin"  # first user becomes admin
    assert "access_token" in body

    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@cloudforge.dev", "password": "SuperSecret123"},
    )
    assert login_resp.status_code == 200
    assert "access_token" in login_resp.json()


def test_login_wrong_password_rejected():
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@cloudforge.dev", "password": "wrong-password"},
    )
    assert resp.status_code == 401


def test_react_detection(tmp_path):
    (tmp_path / "package.json").write_text('{"dependencies": {"react": "^18.0.0", "react-dom": "^18.0.0"}}')
    framework, port = detect_framework(str(tmp_path))
    assert framework == AppFramework.REACT
    assert port == 3000


def test_fastapi_detection(tmp_path):
    (tmp_path / "requirements.txt").write_text("fastapi\nuvicorn\n")
    framework, port = detect_framework(str(tmp_path))
    assert framework == AppFramework.FASTAPI
    assert port == 8000


def test_flask_detection(tmp_path):
    (tmp_path / "requirements.txt").write_text("flask\ngunicorn\n")
    framework, port = detect_framework(str(tmp_path))
    assert framework == AppFramework.FLASK


def test_static_html_detection(tmp_path):
    (tmp_path / "index.html").write_text("<html></html>")
    framework, port = detect_framework(str(tmp_path))
    assert framework == AppFramework.STATIC_HTML
    assert port == 80


def test_dockerfile_generation_contains_expose_port():
    dockerfile = generate_dockerfile(AppFramework.FASTAPI, 8000)
    assert "EXPOSE 8000" in dockerfile
    assert "uvicorn" in dockerfile


@pytest.fixture(scope="session", autouse=True)
def cleanup():
    yield
    db_file = Path("./test.db")
    if db_file.exists():
        db_file.unlink()
