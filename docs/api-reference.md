# API Reference

Base URL: `http://localhost:8000/api/v1` (interactive Swagger UI at `/api/docs`, ReDoc at `/api/redoc`).

All endpoints except `/auth/register` and `/auth/login` require:
```
Authorization: Bearer <access_token>
```

Errors follow a consistent shape:
```json
{ "detail": "Human-readable message" }
```
Validation errors (422) return `{ "detail": [...], "message": "Validation failed" }` with per-field errors.

---

## Authentication

| Method | Path | Description |
|---|---|---|
| POST | `/auth/register` | Create an account. First registered user becomes Admin automatically. Returns `access_token` + `refresh_token` + `user`. |
| POST | `/auth/login` | Exchange email/password for a token pair. |
| POST | `/auth/refresh` | Exchange a `refresh_token` for a new `access_token`. |
| GET | `/auth/me` | Return the current authenticated user. |

**Register/Login request:**
```json
{ "full_name": "Ada Lovelace", "email": "ada@example.com", "password": "at-least-8-chars" }
```
**Response:**
```json
{
  "access_token": "eyJ...", "refresh_token": "eyJ...", "token_type": "bearer",
  "user": { "id": "...", "full_name": "Ada Lovelace", "email": "ada@example.com", "role": "admin", "is_active": true, "avatar_url": null, "created_at": "..." }
}
```

---

## Users (Admin only)

| Method | Path | Description |
|---|---|---|
| GET | `/users` | List all users. |
| PATCH | `/users/{user_id}/role?role=admin` | Change a user's role (`admin`/`user`). |
| PATCH | `/users/{user_id}/deactivate` | Deactivate an account. |

---

## Projects

| Method | Path | Description |
|---|---|---|
| POST | `/projects` | Create a project. `multipart/form-data`: `name`, `description?`, `source_type` (`zip_upload`\|`github`), `file` (if zip), `github_repo_url`/`github_branch` (if github). Triggers framework detection + Dockerfile generation synchronously. |
| GET | `/projects` | List projects (own projects for `user` role, all for `admin`). |
| GET | `/projects/{id}` | Get one project, including its generated `dockerfile_content`. |
| PUT | `/projects/{id}/dockerfile` | Overwrite the Dockerfile before the next deploy. Form field: `dockerfile_content`. |
| DELETE | `/projects/{id}` | Delete a project, its source workspace, and cascade its deployments. |

**Project response shape:**
```json
{
  "id": "...", "name": "my-app", "slug": "my-app-1a2b3c4d",
  "description": null, "source_type": "zip_upload",
  "github_repo_url": null, "github_branch": "main",
  "detected_framework": "fastapi", "detected_port": 8000,
  "created_at": "...", "updated_at": "...", "dockerfile_content": "FROM python:3.12-slim..."
}
```

---

## Deployments

| Method | Path | Description |
|---|---|---|
| POST | `/projects/{project_id}/deployments` | Queue a new deployment (background task: build → push → deploy). Body: `{ "replicas": 1 }`. Returns `202 Accepted` immediately with status `pending`. |
| GET | `/projects/{project_id}/deployments` | List a project's deployment history, newest first. |
| GET | `/deployments/{id}` | Get one deployment including its full log list. |
| GET | `/deployments/{id}/logs` | Get just the logs (stage + message + timestamp), for polling. |
| POST | `/deployments/{id}/scale` | Body: `{ "replicas": N }`. Scales the underlying Kubernetes Deployment. |
| POST | `/deployments/{id}/restart` | Rolling-restarts the pods (patches a restart annotation). |
| DELETE | `/deployments/{id}` | Deletes the Kubernetes Deployment + Service, marks the row `stopped`. |

**Deployment status lifecycle:**
```
pending → analyzing → building → pushing → deploying → running
                                                       ↘ failed
```

**Deployment response shape:**
```json
{
  "id": "...", "project_id": "...", "version": 3, "status": "running",
  "image_name": "cloudforge/my-app-1a2b3c4d", "image_tag": "v3",
  "k8s_deployment_name": "my-app-1a2b3c4d-v3", "k8s_service_name": "my-app-1a2b3c4d-v3-svc",
  "replicas": 1, "exposed_port": 80, "node_port": 31842,
  "live_url": "http://192.168.49.2:31842", "error_message": null,
  "started_at": "...", "finished_at": "...", "created_at": "..."
}
```

---

## Kubernetes cluster management

All scoped to the `KUBE_NAMESPACE` configured in `backend/.env` (default `cloudforge-apps`).

| Method | Path | Description |
|---|---|---|
| GET | `/kubernetes/overview` | Node count, pod/deployment/service totals, running pod count. |
| GET | `/kubernetes/pods` | List pods with status, ready count, restarts, node, age. |
| DELETE | `/kubernetes/pods/{pod_name}` | Delete a pod (recreated automatically if owned by a Deployment). |
| GET | `/kubernetes/pods/{pod_name}/logs?tail=200` | Raw container logs. |
| GET | `/kubernetes/deployments` | List Deployments with desired/available/ready replica counts and image. |
| POST | `/kubernetes/deployments/{name}/scale` | Body: `{ "replicas": N }`. |
| POST | `/kubernetes/deployments/{name}/restart` | Rolling restart. |
| DELETE | `/kubernetes/deployments/{name}` | Delete the Deployment. |
| GET | `/kubernetes/services` | List Services, with resolved `external_url` for NodePort services. |

All of these return `503 { "detail": "..." }` if the cluster is unreachable, rather than crashing — the rest of the dashboard keeps working off DB-backed data.

---

## Monitoring

| Method | Path | Description |
|---|---|---|
| GET | `/monitoring/usage` | Current CPU%, memory%, storage%, network in/out (KB/s), sourced from Prometheus (or `0.0` placeholders if Prometheus is unreachable). |
| GET | `/monitoring/health` | `{ "status": "healthy"|"degraded", "checks": { "api", "database", "kubernetes", "docker" } }`. |

---

## Notifications

| Method | Path | Description |
|---|---|---|
| GET | `/notifications?unread_only=false` | List the current user's notifications, newest first (max 100). |
| POST | `/notifications/{id}/read` | Mark one as read. |
| POST | `/notifications/read-all` | Mark all as read. |

Notifications are created automatically by the deployment pipeline on success/failure.

---

## Analytics

| Method | Path | Description |
|---|---|---|
| GET | `/analytics/summary` | `{ total_projects, total_deployments, running_deployments, failed_deployments, deployments_last_7_days: [{date, count}], framework_breakdown: [{framework, count}] }` |

---

## Health

| Method | Path | Description |
|---|---|---|
| GET | `/` | Service banner (`{ service, status, version }`) — no auth required. |
| GET | `/api/v1/health` | Liveness probe used by Docker/Kubernetes health checks — no auth required. |
