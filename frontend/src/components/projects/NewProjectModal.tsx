import { useState } from "react";
import { UploadCloud, Github } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { api } from "@/lib/api";
import type { Project, ProjectSourceType } from "@/types";
import { cn } from "@/lib/utils";

export function NewProjectModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (p: Project) => void }) {
  const [sourceType, setSourceType] = useState<ProjectSourceType>("zip_upload");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [branch, setBranch] = useState("main");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const form = new FormData();
      form.append("name", name);
      form.append("description", description);
      form.append("source_type", sourceType);
      if (sourceType === "github") {
        form.append("github_repo_url", repoUrl);
        form.append("github_branch", branch);
      } else if (file) {
        form.append("file", file);
      } else {
        throw new Error("Please choose a ZIP file to upload");
      }
      const { data } = await api.post<Project>("/projects", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      onCreated(data);
      onClose();
      setName("");
      setDescription("");
      setRepoUrl("");
      setFile(null);
    } catch (err: any) {
      setError(err?.response?.data?.detail || err.message || "Could not create project");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="New Project">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</div>}

        <div>
          <Label>Project name</Label>
          <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="my-awesome-app" />
        </div>
        <div>
          <Label>Description (optional)</Label>
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="A short summary" />
        </div>

        <div>
          <Label>Source</Label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSourceType("zip_upload")}
              className={cn(
                "flex items-center justify-center gap-2 rounded-md border p-3 text-sm font-medium",
                sourceType === "zip_upload" ? "border-accent bg-accent/10 text-accent" : "border-border text-muted-foreground hover:bg-muted"
              )}
            >
              <UploadCloud className="h-4 w-4" /> Upload ZIP
            </button>
            <button
              type="button"
              onClick={() => setSourceType("github")}
              className={cn(
                "flex items-center justify-center gap-2 rounded-md border p-3 text-sm font-medium",
                sourceType === "github" ? "border-accent bg-accent/10 text-accent" : "border-border text-muted-foreground hover:bg-muted"
              )}
            >
              <Github className="h-4 w-4" /> GitHub Repo
            </button>
          </div>
        </div>

        {sourceType === "zip_upload" ? (
          <div>
            <Label>Source code (.zip)</Label>
            <input
              type="file"
              accept=".zip"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <Label>Repository URL</Label>
              <Input required value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} placeholder="https://github.com/user/repo" />
            </div>
            <div>
              <Label>Branch</Label>
              <Input value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="main" />
            </div>
          </div>
        )}

        <Button type="submit" variant="accent" className="w-full" disabled={loading}>
          {loading ? "Analyzing source..." : "Create Project"}
        </Button>
      </form>
    </Modal>
  );
}
