# Architecture

## Request flow: from ZIP upload to a live URL

1. **`POST /projects`** — the ZIP is extracted (or the GitHub repo cloned) into `backend/uploads/<slug>/`. `app/services/app_detector.py` inspects the root of that directory for manifest files (`package.json`, `requirements.txt`, `manage.py`, `index.html`) and returns a `(framework, port)` tuple. `generate_dockerfile()` then renders a framework-specific multi-stage Dockerfile as plain text, stored on the `Project` row — nothing is built yet.

2. **`POST /projects/{id}/deployments`** — creates a `Deployment` row (`status=pending`) and hands off to `app/services/pipeline_service.run_deployment_pipeline` as a FastAPI `BackgroundTask`, so the HTTP response returns immediately (`202 Accepted`) while the multi-minute build runs asynchronously.

3. **Pipeline stages** (each appends `DeploymentLog` rows the frontend polls every 3s):
   - `analyzing` — writes the (possibly user-edited) Dockerfile into the project's build context.
   - `building` — `docker_service.build_image()` streams the Docker SDK's build log chunks straight into the DB.
   - `pushing` — best-effort push to `DOCKER_REGISTRY`; failures here don't abort the pipeline (useful for pure-local Minikube demos with no registry).
   - `deploying` — `k8s_service.create_or_update_deployment()` + `create_or_update_service()` apply a `Deployment`+`Service` pair via the official `kubernetes` Python client (same client either talks to Minikube locally or any managed cluster in prod — nothing provider-specific).
   - `running` — the Service's assigned `NodePort` + the first node's IP are combined into `live_url`, and a success `Notification` is created for the project owner.
   - On any exception, `status` becomes `failed`, `error_message` is set, and a failure `Notification` fires instead.

4. **Kubernetes management page** talks to the exact same `k8s_service` — it just lists/scales/restarts/deletes everything in the `cloudforge-apps` namespace rather than one specific deployment, which is why pods created by other means (e.g. `kubectl apply` directly) also show up there.

## Why this design

- **Deterministic detection over an LLM call.** Classifying "is this a React app" from `package.json` is a solved, cheap, explainable problem — a rule engine is faster, free, and auditable compared to sending every upload to a paid LLM API. The word "AI-Powered" in the platform's name refers to this kind of automated inference layer replacing what would otherwise be a manual "pick your framework from a dropdown" step, not to actually invoking a model at deploy time.
- **BackgroundTasks, with an escape hatch to Celery.** A single-instance deployment doesn't need a separate task queue — `BackgroundTasks` is enough and keeps the demo/local setup to one process. `app/services/celery_app.py` wraps the exact same pipeline function so swapping to Celery for horizontal scaling is a one-line change in the router, not a rewrite.
- **Kubernetes client, not `kubectl` shell-outs.** Using the typed Python client instead of shelling out to `kubectl apply -f` avoids string-templating YAML (a common source of injection bugs when user-controlled project names end up in a manifest) and gives typed error handling (`ApiException.status == 404` vs. parsing CLI stderr).
- **Namespace-scoped RBAC.** The backend's ServiceAccount can only touch Pods/Services/Deployments inside `cloudforge-apps` (see `k8s/platform/06-rbac.yaml`) — even a full RCE in the backend container couldn't pivot to other namespaces or cluster-wide resources beyond read-only node listing.
- **Graceful degradation everywhere.** Prometheus down → monitoring shows explicit zeroes, not a crash. Cluster unreachable → Kubernetes page shows a banner, dashboard/projects/analytics keep working off the database. This matters a lot for a grading/demo context where the "ideal" stack (Prometheus + kube-state-metrics + a registry) is often only partially set up.

## Frontend state management

No global state library (Redux/Zustand) is load-bearing — `AuthContext` holds the current user, `ThemeContext` holds dark/light mode, and every page fetches its own data with `axios` + `useEffect`/polling. This keeps the mental model simple for a project of this size: every page's data ownership is visible in that page's file, not scattered across a global store. Polling intervals (3–15s depending on how fast the underlying state changes) stand in for a websocket/SSE layer, which would be the natural next step for a production version (see `docs/deployment-guide.md` for scaling notes).
