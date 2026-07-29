import type { DeploymentStatus } from "@/types";

const STAGES: { key: DeploymentStatus; label: string }[] = [
  { key: "analyzing", label: "Analyze" },
  { key: "building", label: "Build" },
  { key: "pushing", label: "Push" },
  { key: "deploying", label: "Deploy" },
  { key: "running", label: "Live" },
];

/**
 * The signature visual: a horizontal "forge rail" showing a deployment's
 * journey from source to a running container, stage by stage.
 */
export function ForgeRail({ status }: { status: DeploymentStatus }) {
  if (status === "failed") {
    return (
      <div className="flex items-center gap-2">
        <span className="forge-node failed" />
        <span className="text-xs font-medium text-danger">Build failed</span>
      </div>
    );
  }
  if (status === "stopped" || status === "pending") {
    return (
      <div className="flex items-center gap-2">
        <span className="forge-node" />
        <span className="text-xs text-muted-foreground">{status === "pending" ? "Queued" : "Stopped"}</span>
      </div>
    );
  }

  const activeIndex = STAGES.findIndex((s) => s.key === status);
  const fillPercent = activeIndex >= 0 ? (activeIndex / (STAGES.length - 1)) * 100 : 0;

  return (
    <div className="w-full">
      <div className="relative mb-2 flex items-center justify-between">
        <div className="forge-rail absolute left-1.5 right-1.5 top-1/2 -translate-y-1/2">
          <div className="forge-rail-fill" style={{ width: `${fillPercent}%` }} />
        </div>
        {STAGES.map((stage, i) => (
          <span
            key={stage.key}
            className={`forge-node relative z-10 ${
              i < activeIndex || status === "running" ? "done" : i === activeIndex ? "active" : ""
            }`}
          />
        ))}
      </div>
      <div className="flex justify-between">
        {STAGES.map((stage) => (
          <span key={stage.key} className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            {stage.label}
          </span>
        ))}
      </div>
    </div>
  );
}
