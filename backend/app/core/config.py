"""
Centralized application settings loaded from environment variables (.env).
Uses pydantic-settings so every value is validated and typed.
"""
from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", case_sensitive=False, extra="ignore")

    APP_NAME: str = "CloudForge"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # Auth
    SECRET_KEY: str = "insecure-dev-secret-change-me"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Database
    DATABASE_URL: str = "postgresql://cloudforge:cloudforge@localhost:5432/cloudforge"

    # Redis / Celery
    REDIS_URL: str = "redis://localhost:6379/0"

    # Docker
    DOCKER_HOST: str = "unix:///var/run/docker.sock"
    DOCKER_REGISTRY: str = "localhost:5000"

    # Kubernetes
    KUBE_CONFIG_PATH: str = "~/.kube/config"
    KUBE_NAMESPACE: str = "cloudforge-apps"
    KUBE_CONTEXT: str = "minikube"

    # GitHub
    GITHUB_CLIENT_ID: str = ""
    GITHUB_CLIENT_SECRET: str = ""

    # CORS
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    # Storage
    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_SIZE_MB: int = 200

    # Monitoring
    PROMETHEUS_URL: str = "http://localhost:9090"
    GRAFANA_URL: str = "http://localhost:3001"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
