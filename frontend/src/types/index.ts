export type UserRole = "admin" | "user";

export interface User {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  avatar_url: string | null;
  created_at: string;
}

export type AppFramework =
  | "react" | "nextjs" | "vue" | "angular" | "static_html"
  | "node" | "express" | "python" | "flask" | "fastapi" | "django" | "unknown";

export type ProjectSourceType = "zip_upload" | "github";

export interface Project {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  source_type: ProjectSourceType;
  github_repo_url: string | null;
  github_branch: string;
  detected_framework: AppFramework;
  detected_port: number;
  created_at: string;
  updated_at: string;
  dockerfile_content?: string | null;
}

export type DeploymentStatus =
  | "pending" | "analyzing" | "building" | "pushing" | "deploying" | "running" | "failed" | "stopped";

export interface Deployment {
  id: string;
  project_id: string;
  version: number;
  status: DeploymentStatus;
  image_name: string | null;
  image_tag: string | null;
  k8s_deployment_name: string | null;
  k8s_service_name: string | null;
  replicas: number;
  exposed_port: number;
  node_port: number | null;
  live_url: string | null;
  error_message: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
}

export interface DeploymentLogEntry {
  stage: string;
  message: string;
  created_at: string;
}

export interface PodInfo {
  name: string;
  status: string;
  ready: string;
  restarts: number;
  node: string | null;
  age: string | null;
}

export interface K8sDeploymentInfo {
  name: string;
  namespace: string;
  replicas_desired: number;
  replicas_available: number;
  replicas_ready: number;
  image: string | null;
}

export interface K8sServiceInfo {
  name: string;
  namespace: string;
  type: string;
  cluster_ip: string | null;
  ports: string[];
  external_url?: string | null;
}

export interface ClusterOverview {
  nodes: number;
  total_pods: number;
  running_pods: number;
  total_deployments: number;
  total_services: number;
  namespace: string;
}

export interface ResourceUsagePoint {
  timestamp: string;
  cpu_percent: number;
  memory_percent: number;
  network_in_kbps: number;
  network_out_kbps: number;
  storage_percent: number;
}

export type NotificationLevel = "info" | "success" | "warning" | "error";

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  level: NotificationLevel;
  is_read: boolean;
  created_at: string;
}

export interface AnalyticsSummary {
  total_projects: number;
  total_deployments: number;
  running_deployments: number;
  failed_deployments: number;
  deployments_last_7_days: { date: string; count: number }[];
  framework_breakdown: { framework: string; count: number }[];
}
