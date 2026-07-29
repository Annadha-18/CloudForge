# Installation Guide

This guide covers three setups, from fastest to most complete:

1. **Docker Compose only** — API + UI + DB running, but deployments will fail at the "Deploy" step (no cluster to deploy to). Good for exploring the dashboard and API.
2. **Docker Compose + Minikube/Kind** — the full experience: deployments actually schedule pods and return a live URL. This is the recommended setup for grading/demos.
3. **Native (no Docker)** — running the backend and frontend directly with Python/Node, useful for active development.

---

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Docker Desktop / Docker Engine | 24+ | Required for building images and running Compose |
| Docker Compose | v2 (bundled with Docker Desktop) | |
| Minikube **or** Kind | latest | Local Kubernetes cluster — pick one |
| kubectl | 1.28+ | Must match your cluster's minor version ±1 |
| Node.js | 20+ | Only needed for native frontend dev |
| Python | 3.12+ | Only needed for native backend dev |
| Git | any | |

All of the above are free and open source.

---

## 1. Clone & configure

```bash
git clone <this-repo> cloudforge
cd cloudforge

cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Edit `backend/.env`:
- `SECRET_KEY` — generate one: `python3 -c "import secrets; print(secrets.token_hex(32))"`
- `DATABASE_URL` — leave as-is for the bundled Postgres container, or point at Supabase (see §4).
- `KUBE_CONTEXT` — set to `minikube` or `kind-<cluster-name>` depending on which you use.

---

## 2. Start a local Kubernetes cluster

**Option A — Minikube**
```bash
minikube start --cpus=4 --memory=6g
minikube addons enable metrics-server   # powers the monitoring page's real metrics
kubectl config current-context           # should print "minikube"
```

**Option B — Kind**
```bash
kind create cluster --name cloudforge
kubectl config use-context kind-cloudforge
```

Either way, confirm `kubectl get nodes` shows a `Ready` node before continuing.

---

## 3. Run the stack

```bash
docker compose up --build
```

This starts: Postgres, Redis, the FastAPI backend, a Celery worker, the React frontend (served by Nginx), Prometheus, Grafana, and a top-level Nginx reverse proxy.

The backend container mounts your host's `~/.kube` config and the Docker socket so it can build images and talk to your local cluster — this is a **development convenience**; see [`deployment-guide.md`](deployment-guide.md) for the production-safe alternative (in-cluster builds with Kaniko/Buildkit and a ServiceAccount).

Wait for `alembic upgrade head` to finish in the backend logs (creates all tables), then open:

- **App:** http://localhost:5173
- **API docs:** http://localhost:8000/api/docs
- **Grafana:** http://localhost:3001 (`admin` / `admin`)
- **Prometheus:** http://localhost:9090

Register an account — the first one becomes an Admin automatically.

### If Prometheus/Grafana metrics look empty

`kube-state-metrics` and `cAdvisor` scrape targets aren't installed by default on Minikube/Kind. Either:
- `minikube addons enable metrics-server` (covers basic CPU/memory), or
- Install kube-state-metrics via Helm for the full breakdown used by the sample Grafana dashboard:
  ```bash
  helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
  helm install kube-state-metrics prometheus-community/kube-state-metrics -n kube-system
  ```
The Monitoring page degrades gracefully to `0%` values (clearly a placeholder, not an error) if these aren't installed — the dashboard won't crash either way.

---

## 4. Using Supabase Postgres instead of the bundled container

1. Create a free project at [supabase.com](https://supabase.com).
2. Copy the connection string from **Project Settings → Database → Connection string (URI)**.
3. Set it in `backend/.env`:
   ```
   DATABASE_URL=postgresql://postgres:[your-password]@db.[project-ref].supabase.co:5432/postgres
   ```
4. Remove the `postgres` service from `docker-compose.yml` (or just ignore it — the backend will use whichever `DATABASE_URL` you set).
5. Run migrations once against Supabase:
   ```bash
   cd backend
   pip install -r requirements.txt
   alembic upgrade head
   ```

---

## 5. Native development (no Docker for backend/frontend)

**Backend:**
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```
Docker and Kubernetes access still work as long as your host has Docker running and a valid kubeconfig — the backend talks to them directly, no container needed.

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```
Vite proxies `/api` to `http://localhost:8000` automatically (see `vite.config.ts`).

---

## 6. Running tests

```bash
cd backend
pip install -r requirements.txt pytest
pytest -v
```

8 tests cover auth (register/login/token rejection) and the framework-detection + Dockerfile-generation logic — the two pieces most worth regression-testing since they're pure functions.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Kubernetes cluster unavailable` on the Kubernetes page | Check `kubectl config current-context` matches `KUBE_CONTEXT` in `backend/.env`; make sure the cluster is running (`minikube status`) |
| Deployment stuck on "Building" forever | Check `docker ps` — the Docker socket might not be mounted/reachable from the backend container |
| `NodePort` URL doesn't load | On Minikube, `localhost:<port>` may not route directly — run `minikube service <service-name> -n cloudforge-apps --url` to get a reachable URL, or use `minikube tunnel` for LoadBalancer-style access |
| 401 errors right after login | Clock skew between your machine and the container can invalidate JWTs — ensure both are NTP-synced |
