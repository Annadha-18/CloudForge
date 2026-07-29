# Database Schema

CloudForge uses PostgreSQL (works identically on a local container or Supabase's hosted Postgres). Schema is managed with Alembic — see `backend/alembic/versions/0001_initial_schema.py` for the exact DDL.

## Entity-relationship overview

```
users (1) ───────< (N) projects (1) ───────< (N) deployments (1) ───────< (N) deployment_logs
  │
  └──────< (N) notifications
```

## Tables

### `users`
| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| full_name | varchar(120) | |
| email | varchar(255) | unique, indexed |
| hashed_password | varchar(255) | bcrypt |
| role | enum(`admin`,`user`) | default `user`; first-ever registrant is promoted to `admin` |
| is_active | boolean | default true; deactivated users can't log in |
| avatar_url | varchar(500) | nullable |
| github_access_token | varchar(500) | nullable — optional, for private repo cloning |
| created_at / updated_at | timestamptz | |

### `projects`
| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| owner_id | UUID (FK → users.id, `ON DELETE CASCADE`) | |
| name | varchar(120) | |
| slug | varchar(140) | unique, indexed; used in generated image names |
| description | text | nullable |
| source_type | enum(`zip_upload`,`github`) | |
| github_repo_url | varchar(500) | nullable |
| github_branch | varchar(120) | default `main` |
| source_path | varchar(500) | on-disk path to the extracted/cloned source |
| detected_framework | enum(12 values, see below) | |
| detected_port | integer | default per-framework (e.g. 3000 for React, 8000 for FastAPI) |
| dockerfile_content | text | auto-generated, user-editable |
| created_at / updated_at | timestamptz | |

**`detected_framework` enum values:** `react`, `nextjs`, `vue`, `angular`, `static_html`, `node`, `express`, `python`, `flask`, `fastapi`, `django`, `unknown`.

### `deployments`
| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| project_id | UUID (FK → projects.id, `ON DELETE CASCADE`) | |
| version | integer | auto-incremented per project |
| status | enum(8 values, see below) | |
| image_name / image_tag | varchar | e.g. `cloudforge/my-app-1a2b3c4d` / `v3` |
| k8s_namespace / k8s_deployment_name / k8s_service_name | varchar | set once provisioned |
| replicas | integer | default 1 |
| exposed_port | integer | default 80 (Service port) |
| node_port | integer | nullable — assigned by Kubernetes for NodePort services |
| live_url | varchar(500) | nullable — `http://<node-ip>:<node-port>` once running |
| error_message | text | nullable — populated on failure |
| started_at / finished_at | timestamptz | nullable |
| created_at | timestamptz | |

**`status` enum values:** `pending`, `analyzing`, `building`, `pushing`, `deploying`, `running`, `failed`, `stopped`.

### `deployment_logs`
| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| deployment_id | UUID (FK → deployments.id, `ON DELETE CASCADE`) | |
| stage | varchar(50) | `analyze` \| `build` \| `push` \| `deploy` \| `runtime` |
| message | text | one line of build/deploy output |
| created_at | timestamptz | ordering key for the live log stream |

### `notifications`
| Column | Type | Notes |
|---|---|---|
| id | UUID (PK) | |
| user_id | UUID (FK → users.id, `ON DELETE CASCADE`) | |
| title | varchar(200) | |
| message | text | |
| level | enum(`info`,`success`,`warning`,`error`) | |
| is_read | boolean | default false |
| created_at | timestamptz | |

## Indexes

- `ix_users_email` on `users(email)` — login lookups.
- `ix_projects_slug` on `projects(slug)` — uniqueness + fast lookup for image naming.
- Implicit indexes on all primary/foreign keys (Postgres default).

## Notes on design choices

- **UUID primary keys** rather than auto-increment integers, so IDs are safe to expose in URLs/API responses without leaking row counts.
- **Cascading deletes** on `owner_id`/`project_id`/`deployment_id`/`user_id` foreign keys mean deleting a user or project cleanly removes everything downstream — no orphaned rows.
- **Enums are stored as native Postgres enum types** (via SQLAlchemy's `Enum`), not free-text, so invalid statuses can't be inserted at the DB layer even if application code has a bug.
- **`deployment_logs` is append-only** and never updated — it's the audit trail for exactly what happened during a build/deploy, which is what the frontend's live log viewer polls.
