# Deployment Guide

This covers deploying **CloudForge itself** (not the user apps it manages — that's automatic, see `k8s/templates/`) to a real cloud provider. Everything below uses each provider's free tier where one exists.

---

## Choosing a target

| Provider | Free-tier cluster option | Notes |
|---|---|---|
| AWS | EKS has no free control plane, but you can run a single-node **kOps** or **k3s** cluster on a `t3.micro`/`t2.micro` (Free Tier eligible EC2) | Cheapest genuinely free path on AWS |
| Azure | AKS control plane is free; you pay only for the worker VM (`B1s` fits the Azure free credits) | Easiest managed option below |
| GCP | GKE Autopilot has a free control plane on the Free Tier + $300 credit for new accounts | Best all-around free option |
| Anywhere else | A single VM running **k3s** (lightweight Kubernetes) | Works identically on a $0 Oracle Cloud "Always Free" ARM instance |

The manifests in `k8s/platform/` are vendor-neutral — the only provider-specific pieces are the Ingress controller and how you obtain a kubeconfig.

---

## 1. Provision a cluster

**GCP (GKE Autopilot, recommended for a free demo cluster):**
```bash
gcloud container clusters create-auto cloudforge \
  --region=us-central1
gcloud container clusters get-credentials cloudforge --region=us-central1
```

**Azure (AKS):**
```bash
az group create --name cloudforge-rg --location eastus
az aks create --resource-group cloudforge-rg --name cloudforge \
  --node-count 1 --node-vm-size Standard_B2s --generate-ssh-keys
az aks get-credentials --resource-group cloudforge-rg --name cloudforge
```

**Any VM (k3s — cheapest path, works on AWS/GCP/Azure/Oracle free tiers alike):**
```bash
curl -sfL https://get.k3s.io | sh -
sudo cat /etc/rancher/k3s/k3s.yaml   # your kubeconfig
```

Confirm access:
```bash
kubectl get nodes
```

---

## 2. Install an Ingress controller

```bash
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/cloud/deploy.yaml
```
(k3s ships Traefik by default — either works; adjust `ingressClassName` in `k8s/platform/07-ingress.yaml` if you keep Traefik.)

---

## 3. Push images to a registry

GitHub Container Registry (free for public repos) is used by the CI/CD pipeline in `.github/workflows/ci-cd.yml`. To do it manually:

```bash
docker build -t ghcr.io/<you>/cloudforge-backend:latest ./backend
docker build -t ghcr.io/<you>/cloudforge-frontend:latest ./frontend
docker push ghcr.io/<you>/cloudforge-backend:latest
docker push ghcr.io/<you>/cloudforge-frontend:latest
```

Update the `image:` fields in `k8s/platform/04-backend.yaml` and `05-frontend.yaml` to match.

---

## 4. Create secrets

```bash
kubectl create namespace cloudforge-system
kubectl create secret generic cloudforge-secrets \
  --namespace cloudforge-system \
  --from-literal=DATABASE_URL="postgresql://postgres:<password>@<supabase-host>:5432/postgres" \
  --from-literal=SECRET_KEY="$(python3 -c 'import secrets; print(secrets.token_hex(32))')" \
  --from-literal=REDIS_URL="redis://redis:6379/0"
```
Using **Supabase's free Postgres tier** here removes the need to run/manage a database StatefulSet in the cluster at all — recommended for a lean deployment.

---

## 5. Apply manifests

```bash
kubectl apply -f k8s/platform/00-namespace.yaml
kubectl apply -f k8s/platform/06-rbac.yaml
kubectl apply -f k8s/platform/03-redis.yaml
kubectl apply -f k8s/platform/04-backend.yaml
kubectl apply -f k8s/platform/05-frontend.yaml
kubectl apply -f k8s/platform/07-ingress.yaml
kubectl apply -f k8s/platform/08-hpa.yaml
```
(Skip `02-postgres.yaml` if you're using Supabase.)

Run migrations once against the live database:
```bash
kubectl run cloudforge-migrate --rm -it --restart=Never \
  --namespace cloudforge-system \
  --image=ghcr.io/<you>/cloudforge-backend:latest \
  --env="DATABASE_URL=<same-as-secret>" \
  -- alembic upgrade head
```

---

## 6. Point DNS at your Ingress

```bash
kubectl get ingress -n cloudforge-system   # note the external IP/hostname
```
Create an A record for your domain pointing at that IP, and update `host:` in `07-ingress.yaml` to match. For a quick demo without a domain, `/etc/hosts` mapping to the Ingress IP works fine.

---

## 7. Building user apps safely in a shared cluster (production hardening)

The default setup mounts the host's Docker socket into the backend container for simplicity in local/dev use (see `docker-compose.yml`). **Don't do this in a shared production cluster** — a container with Docker-socket access can effectively root the node.

For production, swap the build step in `app/services/docker_service.py` for a rootless, in-cluster builder:
- **Kaniko** — runs as a Kubernetes Job per build, needs no privileged access, pushes straight to a registry.
- **Buildkit (rootless mode)** — similar tradeoffs, slightly more setup.

The rest of the pipeline (framework detection → Dockerfile generation → `kubectl apply`) is unaffected; only the "how is the image actually built" step changes.

---

## 8. CI/CD

`.github/workflows/ci-cd.yml` already does steps 3–6 automatically on every push to `main`, provided you set these repository secrets:
- `KUBE_CONFIG_BASE64` — `base64 -w0 ~/.kube/config` of a kubeconfig scoped to your cluster
- (GHCR auth uses the built-in `GITHUB_TOKEN`, no extra secret needed for public repos)

---

## Cost-control tips for staying inside free tiers

- Use GKE Autopilot or a single k3s VM instead of a multi-node managed cluster.
- Keep `replicas: 1` on `postgres`/`redis` if self-hosting, or use Supabase's free Postgres and Redis Labs' / Upstash's free Redis tier instead.
- Set the HPA `maxReplicas` conservatively (`k8s/platform/08-hpa.yaml` defaults to 6) to avoid runaway scaling costs.
- Turn off Grafana/Prometheus in the compose file for pure demo purposes if resources are tight — the dashboard falls back gracefully without them.
