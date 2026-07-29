#!/usr/bin/env bash
# One-shot local bootstrap: copies env files, builds & starts the full stack.
set -euo pipefail

cd "$(dirname "$0")/.."

echo "==> Copying environment files (skipping any that already exist)"
[ -f backend/.env ] || cp backend/.env.example backend/.env
[ -f frontend/.env ] || cp frontend/.env.example frontend/.env
[ -f .env ] || cp .env.example .env

echo "==> Generating a random SECRET_KEY for backend/.env"
if grep -q "insecure-dev-secret-change-me\|change_this_to_a_long_random_secret" backend/.env 2>/dev/null; then
  SECRET=$(python3 -c "import secrets; print(secrets.token_hex(32))" 2>/dev/null || openssl rand -hex 32)
  sed -i.bak "s#SECRET_KEY=.*#SECRET_KEY=${SECRET}#" backend/.env && rm -f backend/.env.bak
fi

echo "==> Checking for a Kubernetes context"
if ! kubectl config current-context >/dev/null 2>&1; then
  echo "    No active kubectl context found. Start Minikube or Kind first:"
  echo "      minikube start --cpus=4 --memory=6g"
  echo "    (deployments will queue but fail at the 'deploying' stage without a cluster)"
fi

echo "==> Building and starting the stack (this can take a few minutes on first run)"
docker compose up --build -d

echo ""
echo "CloudForge is starting up. Once containers report healthy:"
echo "  App:        http://localhost:5173"
echo "  API docs:   http://localhost:8000/api/docs"
echo "  Grafana:    http://localhost:3001  (admin/admin)"
echo "  Prometheus: http://localhost:9090"
echo ""
echo "Tail logs with: docker compose logs -f backend"
