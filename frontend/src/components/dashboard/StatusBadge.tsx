import { Badge } from "@/components/ui/badge";
import type { DeploymentStatus } from "@/types";

const MAP: Record<DeploymentStatus, { variant: "default" | "accent" | "success" | "warning" | "danger" | "outline"; label: string }> = {
  pending: { variant: "outline", label: "Pending" },
  analyzing: { variant: "accent", label: "Analyzing" },
  building: { variant: "accent", label: "Building" },
  pushing: { variant: "accent", label: "Pushing" },
  deploying: { variant: "accent", label: "Deploying" },
  running: { variant: "success", label: "Running" },
  failed: { variant: "danger", label: "Failed" },
  stopped: { variant: "default", label: "Stopped" },
};

export function StatusBadge({ status }: { status: DeploymentStatus }) {
  const { variant, label } = MAP[status];
  return <Badge variant={variant}>{label}</Badge>;
}
