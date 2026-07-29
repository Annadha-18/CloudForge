import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Github, UploadCloud, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import type { Project } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { NewProjectModal } from "@/components/projects/NewProjectModal";
import { FRAMEWORK_LABELS, formatRelativeTime } from "@/lib/utils";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, []);

  function load() {
    api.get<Project[]>("/projects").then((res) => {
      setProjects(res.data);
      setLoading(false);
    });
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this project and all its deployments?")) return;
    await api.delete(`/projects/${id}`);
    setProjects((prev) => prev.filter((p) => p.id !== id));
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold">Projects</h2>
          <p className="text-sm text-muted-foreground">Upload source code or connect a repository to get started.</p>
        </div>
        <Button variant="accent" onClick={() => setShowModal(true)}>
          <Plus className="h-4 w-4" /> New Project
        </Button>
      </div>

      {loading && <p className="text-sm text-muted-foreground">Loading projects...</p>}

      {!loading && projects.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center py-16 text-center">
            <UploadCloud className="mb-3 h-10 w-10 text-muted-foreground" />
            <p className="font-medium">No projects yet</p>
            <p className="mb-4 text-sm text-muted-foreground">Create one to detect its framework and generate a Dockerfile automatically.</p>
            <Button variant="accent" onClick={() => setShowModal(true)}>
              <Plus className="h-4 w-4" /> New Project
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => (
          <Card key={p.id} className="group relative">
            <CardContent className="pt-5">
              <div className="mb-3 flex items-start justify-between">
                <div>
                  <Link to={`/projects/${p.id}`} className="font-display text-base font-semibold hover:text-accent">
                    {p.name}
                  </Link>
                  <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{p.description || "No description"}</p>
                </div>
                <button
                  onClick={() => handleDelete(p.id)}
                  className="rounded-md p-1.5 text-muted-foreground opacity-0 hover:bg-danger/10 hover:text-danger group-hover:opacity-100"
                  aria-label="Delete project"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mb-3 flex items-center gap-2">
                <Badge variant="accent">{FRAMEWORK_LABELS[p.detected_framework]}</Badge>
                <Badge variant="outline">
                  {p.source_type === "github" ? <Github className="mr-1 h-3 w-3 inline" /> : <UploadCloud className="mr-1 h-3 w-3 inline" />}
                  {p.source_type === "github" ? "GitHub" : "ZIP Upload"}
                </Badge>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Port {p.detected_port}</span>
                <span>Created {formatRelativeTime(p.created_at)}</span>
              </div>
              <Link to={`/projects/${p.id}`}>
                <Button variant="outline" size="sm" className="mt-4 w-full">
                  Manage Project
                </Button>
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>

      <NewProjectModal open={showModal} onClose={() => setShowModal(false)} onCreated={() => load()} />
    </div>
  );
}
