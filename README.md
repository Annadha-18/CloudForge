# CloudForge

**AI-Powered Cloud Application Deployment & Management Platform**

CloudForge lets you push source code (a ZIP file or a GitHub repository) and get back a running, load-balanced application on Kubernetes — with an auto-detected framework, an auto-generated Dockerfile, live build logs, a public URL, and a full SaaS-style dashboard for managing it afterwards.

Built as a final-year Cloud Computing capstone / portfolio project. Every tool used has a free tier: Docker, Kubernetes (Minikube/Kind), PostgreSQL (or Supabase's free Postgres), Prometheus, Grafana, and GitHub Actions.

---

## What it does

1. **Create a project** — upload a `.zip` of your source code, or connect a GitHub repo + branch.
2. **Auto-detection** — CloudForge inspects `package.json` / `requirements.txt` / `manage.py` / etc. and classifies the app (React, Next.js, Vue, Angular, static HTML, Node, Express, Python, Flask, FastAPI, Django).
3. **Dockerfile generation** — a production-lean, multi-stage Dockerfile is generated for the detected framework. You can review and hand-edit it before deploying.
4. **Deploy** — click "Deploy" and CloudForge builds the Docker image, pushes it to a registry, applies a Kubernetes `Deployment` + `Service`, and resolves a live URL — all tracked stage-by-stage with streaming logs.
5. **Manage** — scale replicas, restart, roll back, or delete the deployment; browse the cluster's pods/deployments/services directly; watch CPU/RAM/network/storage graphs; get notified on success or failure.

## Architecture

```
┌──────────────┐      ┌───────────────────┐      ┌──────────────────────┐
│  React SPA   │◄────►│   FastAPI (JWT)   │◄────►│ PostgreSQL / Supabase│
│ Tailwind+    │      │  REST API layer   │      └──────────────────────┘
│ shadcn UI    │      └────────┬──────────┘
└──────────────┘               │
                                ▼
                 ┌─────────────────────────────┐
                 │   Deployment Pipeline        │
                 │  analyze → dockerfile →      │
                 │  docker build → push →       │
                 │  kubectl apply (Deploy+Svc)  │
                 └────────┬──────────┬──────────┘
                          ▼          ▼
                  ┌────────────┐ ┌─────────────────┐
                  │   Docker   │ │ Kubernetes       │
                  │   Engine   │ │ (Minikube/Kind/  │
                  └────────────┘ │  EKS/AKS/GKE)    │
                                 └────────┬─────────┘
                                          ▼
                              ┌────────────────────┐
                              │ Prometheus + Grafana│
                              └────────────────────┘
```

See [`docs/architecture.md`](docs/architecture.md) for the full breakdown, and [`docs/database-schema.md`](docs/database-schema.md) for the data model.

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, shadcn-style components, Recharts |
| Backend | FastAPI, SQLAlchemy 2.0, Pydantic v2, JWT (python-jose), Alembic |
| Database | PostgreSQL (local or Supabase free tier) |
| Containers | Docker SDK for Python, multi-stage Dockerfiles |
| Orchestration | Kubernetes (Minikube / Kind locally; any managed cluster in prod) via the official `kubernetes` Python client |
| Monitoring | Prometheus + Grafana, kube-state-metrics/cAdvisor |
| CI/CD | GitHub Actions (lint → test → build → push → deploy) |
| Background jobs | Celery + Redis (optional, for scaling build workers horizontally) |

## Quick start

```bash
git clone <this-repo> cloudforge && cd cloudforge
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
docker compose up --build
```

- Frontend: http://localhost:5173 (or http://localhost if using the top-level Nginx proxy)
- API docs (Swagger): http://localhost:8000/api/docs
- Grafana: http://localhost:3001 (admin/admin)
- Prometheus: http://localhost:9090

The **first account you register becomes an Admin automatically** — convenient for grading/demo, disable in `app/routers/auth.py` for real production use.

Full setup (including Minikube/Kind for actual pod scheduling) is in [`docs/installation-guide.md`](docs/installation-guide.md).

## Repository layout

```
cloudforge/
├── backend/                 FastAPI app, services, models, Alembic migrations, tests
├── frontend/                React + TypeScript + Tailwind SPA
├── docker/                  Prometheus/Grafana/Nginx configs for docker-compose
├── docker-compose.yml       Full local stack
├── k8s/
│   ├── platform/            Manifests for CloudForge itself (namespaces, RBAC, backend, frontend, ingress, HPA)
│   └── templates/           Reference manifests mirroring what the backend generates per user app
├── .github/workflows/       CI/CD pipeline
└── docs/                    Architecture, API reference, DB schema, install & deploy guides
```

## Documentation

- [Installation Guide](docs/installation-guide.md) — local dev setup, Minikube/Kind, Supabase
- [Deployment Guide](docs/deployment-guide.md) — shipping CloudForge itself to AWS/Azure/GCP
- [API Reference](docs/api-reference.md) — every endpoint, request/response shapes
- [Database Schema](docs/database-schema.md) — tables, relationships, enums
- [Architecture](docs/architecture.md) — how the pieces fit together

## Security notes

- Passwords hashed with bcrypt; short-lived JWT access tokens + longer-lived refresh tokens.
- Role-based access control (`admin` / `user`) enforced on every mutating endpoint.
- The backend's Kubernetes RBAC is scoped to the `cloudforge-apps` namespace only — it cannot touch cluster-wide resources beyond read-only node listing.
- Uploaded ZIPs are size-capped and extracted into a per-project sandbox directory; never executed directly, only containerized.
- All secrets are environment variables — never hardcoded (see `.env.example` files); `k8s/platform/01-secrets.yaml` is a template, not a real secret.

## License

MIT — use freely for coursework, interviews, or as a base for your own SaaS.
