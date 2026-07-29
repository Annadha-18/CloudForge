import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Rocket, Save, Github, UploadCloud, ArrowLeft } from "lucide-react";
import { api } from "@/lib/api";
import type { Deployment, Project } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/input";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { ForgeRail } from "@/components/dashboard/ForgeRail";
import { FRAMEWORK_LABELS, formatRelativeTime } from "@/lib/utils";

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const [project, setProject] = useState<Project | null>(null);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [dockerfile, setDockerfile] = useState("");
  const [deploying, setDeploying] = useState(false);
  const [savingDockerfile, setSavingDockerfile] = useState(false);

  useEffect(() => {
    load();
    const interval = setInterval(loadDeployments, 5000);
    return () => clearInterval(interval);
  }, [projectId]);

  function load() {
    api.get<Project>(`/projects/${projectId}`).then((res) => {
      setProject(res.data);
      setDockerfile(res.data.dockerfile_content || "");
    });
    loadDeployments();
  }

  function loadDeployments() {
    api.get<Deployment[]>(`/projects/${projectId}/deployments`).then((res) => setDeployments(res.data));
  }

  async function handleDeploy() {
    setDeploying(true);
    try {
      await api.post(`/projects/${projectId}/deployments`, { replicas: 1 });
      loadDeployments();
    } finally {
      setDeploying(false);
    }
  }

  async function handleSaveDockerfile() {
    setSavingDockerfile(true);
    try {
      const form = new FormData();
      form.append("dockerfile_content", dockerfile);
      await api.put(`/projects/${projectId}/dockerfile`, form, { headers: { "Content-Type": "multipart/form-data" } });
    } finally {
      setSavingDockerfile(false);
    }
  }

  if (!project) return <p className="text-sm text-muted-foreground">Loading project...</p>;

  return (
    <div className="space-y-6">
      <Link to="/projects" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to projects
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold">{project.name}</h2>
          <p className="text-sm text-muted-foreground">{project.description || "No description"}</p>
          <div className="mt-2 flex items-center gap-2">
            <Badge variant="accent">{FRAMEWORK_LABELS[project.detected_framework]}</Badge>
            <Badge variant="outline">
              {project.source_type === "github" ? <Github className="mr-1 h-3 w-3 inline" /> : <UploadCloud className="mr-1 h-3 w-3 inline" />}
              {project.source_type === "github" ? project.github_repo_url : "ZIP Upload"}
            </Badge>
            <Badge variant="outline">Port {project.detected_port}</Badge>
          </div>
        </div>
        <Button variant="accent" onClick={handleDeploy} disabled={deploying}>
          <Rocket className="h-4 w-4" /> {deploying ? "Queuing deployment..." : "Deploy"}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Generated Dockerfile</CardTitle>
          <Button variant="outline" size="sm" onClick={handleSaveDockerfile} disabled={savingDockerfile}>
            <Save className="h-3.5 w-3.5" /> {savingDockerfile ? "Saving..." : "Save changes"}
          </Button>
        </CardHeader>
        <CardContent>
          <Textarea rows={14} value={dockerfile} onChange={(e) => setDockerfile(e.target.value)} className="min-h-[280px]" />
          <p className="mt-2 text-xs text-muted-foreground">
            Auto-generated from the detected framework. Edit freely — your changes are used for the next deployment.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Deployment History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {deployments.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">No deployments yet. Click Deploy to ship your first build.</p>
          )}
          {deployments.map((d) => (
            <Link
              to={`/deployments/${d.id}`}
              key={d.id}
              className="block rounded-md border border-border p-4 transition-colors hover:border-accent/40"
            >
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">Version {d.version}</p>
                  <p className="text-xs text-muted-foreground">{formatRelativeTime(d.created_at)}</p>
                </div>
                <StatusBadge status={d.status} />
              </div>
              <ForgeRail status={d.status} />
              {d.live_url && (
                <p className="mt-3 truncate text-xs text-accent">{d.live_url}</p>
              )}
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
