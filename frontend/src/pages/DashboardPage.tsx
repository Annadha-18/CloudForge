import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FolderGit2, Rocket, CheckCircle2, XCircle, Plus, ArrowUpRight } from "lucide-react";
import { api } from "@/lib/api";
import type { AnalyticsSummary, Deployment, Project } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ForgeRail } from "@/components/dashboard/ForgeRail";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { FRAMEWORK_LABELS, formatRelativeTime } from "@/lib/utils";

export default function DashboardPage() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [recentDeployments, setRecentDeployments] = useState<(Deployment & { projectName: string })[]>([]);

  useEffect(() => {
    api.get<AnalyticsSummary>("/analytics/summary").then((res) => setSummary(res.data));
    api.get<Project[]>("/projects").then(async (res) => {
      setProjects(res.data);
      const all: (Deployment & { projectName: string })[] = [];
      for (const project of res.data.slice(0, 5)) {
        const { data } = await api.get<Deployment[]>(`/projects/${project.id}/deployments`);
        data.slice(0, 2).forEach((d) => all.push({ ...d, projectName: project.name }));
      }
      all.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      setRecentDeployments(all.slice(0, 5));
    });
  }, []);

  const stats = [
    { label: "Projects", value: summary?.total_projects ?? "—", icon: FolderGit2, color: "text-primary" },
    { label: "Total Deployments", value: summary?.total_deployments ?? "—", icon: Rocket, color: "text-accent" },
    { label: "Running", value: summary?.running_deployments ?? "—", icon: CheckCircle2, color: "text-success" },
    { label: "Failed", value: summary?.failed_deployments ?? "—", icon: XCircle, color: "text-danger" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold">Welcome back</h2>
          <p className="text-sm text-muted-foreground">Here's what's happening across your projects.</p>
        </div>
        <Link to="/projects">
          <Button variant="accent">
            <Plus className="h-4 w-4" /> New Project
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="flex items-center justify-between pt-5">
              <div>
                <p className="text-sm text-muted-foreground">{s.label}</p>
                <p className="font-display text-2xl font-semibold">{s.value}</p>
              </div>
              <s.icon className={`h-8 w-8 opacity-80 ${s.color}`} />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Deployments</CardTitle>
          <Link to="/projects" className="flex items-center gap-1 text-sm text-accent hover:underline">
            View all <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent className="space-y-4">
          {recentDeployments.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No deployments yet. Create a project and ship your first build.
            </p>
          )}
          {recentDeployments.map((d) => (
            <Link
              to={`/deployments/${d.id}`}
              key={d.id}
              className="block rounded-md border border-border p-4 transition-colors hover:border-accent/40"
            >
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">{d.projectName} <span className="text-muted-foreground">v{d.version}</span></p>
                  <p className="text-xs text-muted-foreground">{formatRelativeTime(d.created_at)}</p>
                </div>
                <StatusBadge status={d.status} />
              </div>
              <ForgeRail status={d.status} />
            </Link>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Framework Mix</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          {(summary?.framework_breakdown || []).map((f) => (
            <div key={f.framework} className="rounded-md border border-border px-3 py-2 text-sm">
              <span className="font-medium">{FRAMEWORK_LABELS[f.framework] || f.framework}</span>
              <span className="ml-2 text-muted-foreground">{f.count}</span>
            </div>
          ))}
          {(!summary || summary.framework_breakdown.length === 0) && (
            <p className="text-sm text-muted-foreground">No projects analyzed yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
