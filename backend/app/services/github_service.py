"""
Clones a public (or token-authenticated) GitHub repository to a local
workspace directory so it can be analyzed and containerized.
"""
import shutil
from pathlib import Path

import git

from app.core.config import settings


def clone_repository(repo_url: str, branch: str, dest_dir: str, github_token: str | None = None) -> str:
    dest = Path(dest_dir)
    if dest.exists():
        shutil.rmtree(dest)
    dest.mkdir(parents=True, exist_ok=True)

    clone_url = repo_url
    if github_token and repo_url.startswith("https://"):
        clone_url = repo_url.replace("https://", f"https://{github_token}@")

    git.Repo.clone_from(clone_url, dest, branch=branch, depth=1)
    return str(dest)
