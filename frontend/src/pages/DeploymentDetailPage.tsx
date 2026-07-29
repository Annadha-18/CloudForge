import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ExternalLink, RotateCw, Trash2, Minus, Plus } from "lucide-react";
import { api } from "@/lib/api";
import type { Deployment, DeploymentLogEntry } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { ForgeRail } from "@/components/dashboard/ForgeRail";

export default function DeploymentDetailPage() {
  const { deploymentId } = useParams();
  const [deployment, setDeployment] = useState<Deployment | null>(null);
  const [logs, setLogs] = useState<DeploymentLogEntry[]>([]);
  const logsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    load();
    const interval = setInterval(load, 3000);
    return () => clearInterval(interval);
  }, [deploymentId]);

  useEffect(() => {
    logsRef.current?.scrollTo({ top: logsRef.current.scrollHeight });
  }, [logs]);

  function load() {
    api.get<Deployment>(`/deployments/${deploymentId}`).then((res) => setDeployment(res.data));
    api.get<DeploymentLogEntry[]>(`/deployments/${deploymentId}/logs`).then((res) => setLogs(res.data));
  }

  async function handleScale(delta: number) {
    if (!deployment) return;
    const replicas = Math.max(0, deployment.replicas + delta);
    await api.post(`/deployments/${deploymentId}/scale`, { replicas });
    load();
  }

  async function handleRestart() {
    await api.post(`/deployments/${deploymentId}/restart`);
    load();
  }

  async function handleDelete() {
    if (!confirm("Stop and delete this deployment from the cluster?")) return;
    await api.delete(`/deployments/${deploymentId}`);
    load();
  }

  if (!deployment) return <p className="text-sm text-muted-foreground">Loading deployment...</p>;

  const isTerminal = deployment.status === "running" || deployment.status === "failed" || deployment.status === "stopped";

  return (
    <div className="space-y-6">
      <Link to={`/projects/${deployment.project_id}`} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to project
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="font-display text-xl font-semibold">Deployment v{deployment.version}</h2>
            <StatusBadge status={deployment.status} />
          </div>
          {deployment.live_url && (
            <a href={deployment.live_url} target="_blank" rel="noreferrer" className="mt-1 flex items-center gap-1 text-sm text-accent hover:underline">
              {deployment.live_url} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          {deployment.error_message && <p className="mt-1 text-sm text-danger">{deployment.error_message}</p>}
        </div>

        {isTerminal && deployment.status !== "stopped" && (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-md border border-border px-2 py-1">
              <button onClick={() => handleScale(-1)} className="rounded p-1 hover:bg-muted"><Minus className="h-3.5 w-3.5" /></button>
              <span className="w-6 text-center text-sm font-medium">{deployment.replicas}</span>
              <button onClick={() => handleScale(1)} className="rounded p-1 hover:bg-muted"><Plus className="h-3.5 w-3.5" /></button>
            </div>
            <Button variant="outline" size="sm" onClick={handleRestart}>
              <RotateCw className="h-3.5 w-3.5" /> Restart
            </Button>
            <Button variant="destructive" size="sm" onClick={handleDelete}>
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </Button>
          </div>
        )}
      </div>

      <Card>
        <CardContent className="pt-6">
          <ForgeRail status={deployment.status} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Live Build & Deploy Logs</CardTitle>
        </CardHeader>
        <CardContent>
          <div ref={logsRef} className="h-96 overflow-y-auto rounded-md bg-background p-4 font-mono text-xs">
            {logs.length === 0 && <p className="text-muted-foreground">Waiting for logs...</p>}
            {logs.map((log, i) => (
              <div key={i} className="mb-1 flex gap-2">
                <span className="shrink-0 text-muted-foreground">[{log.stage}]</span>
                <span className="whitespace-pre-wrap break-all">{log.message}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
