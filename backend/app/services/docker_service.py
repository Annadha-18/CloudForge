"""
Thin wrapper around the Docker SDK for building and pushing images.

All calls are synchronous and meant to be run inside a background task /
Celery worker so the request thread is never blocked on a multi-minute build.
"""
import io
import logging
from collections.abc import Callable

import docker
from docker.errors import APIError, BuildError

from app.core.config import settings

logger = logging.getLogger("cloudforge.docker")


class DockerService:
    def __init__(self):
        self._client: docker.DockerClient | None = None

    @property
    def client(self) -> docker.DockerClient:
        """Lazily connect so the API can boot even if the Docker socket
        isn't reachable yet (e.g. during local dev without Docker running)."""
        if self._client is None:
            self._client = docker.DockerClient(base_url=settings.DOCKER_HOST)
        return self._client

    def build_image(self, context_path: str, dockerfile_name: str, image_name: str, tag: str, on_log: Callable[[str], None] | None = None) -> str:
        """Build an image from `context_path`, streaming build logs via `on_log`."""
        full_tag = f"{image_name}:{tag}"
        try:
            _, build_logs = self.client.images.build(
                path=context_path,
                dockerfile=dockerfile_name,
                tag=full_tag,
                rm=True,
                forcerm=True,
            )
            for chunk in build_logs:
                line = chunk.get("stream") or chunk.get("status") or ""
                if line and on_log:
                    on_log(line.strip())
            return full_tag
        except BuildError as exc:
            if on_log:
                on_log(f"BUILD ERROR: {exc}")
            raise
        except APIError as exc:
            if on_log:
                on_log(f"DOCKER API ERROR: {exc}")
            raise

    def push_image(self, full_tag: str, on_log: Callable[[str], None] | None = None) -> None:
        registry_tag = f"{settings.DOCKER_REGISTRY}/{full_tag}"
        image = self.client.images.get(full_tag)
        image.tag(registry_tag)
        for chunk in self.client.images.push(registry_tag, stream=True, decode=True):
            status = chunk.get("status", "")
            if status and on_log:
                on_log(status)

    def remove_image(self, full_tag: str) -> None:
        try:
            self.client.images.remove(full_tag, force=True)
        except APIError:
            logger.warning("Could not remove image %s (may already be gone)", full_tag)


docker_service = DockerService()
