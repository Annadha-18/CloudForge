import { useEffect, useState } from "react";
import { Boxes, Server, Network, RotateCw, Trash2, Minus, Plus, AlertTriangle } from "lucide-react";
import { api } from "@/lib/api";
import type { ClusterOverview, K8sDeploymentInfo, K8sServiceInfo, PodInfo } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Tab = "pods" | "deployments" | "services";

export default function KubernetesPage() {
  const [tab, setTab] = useState<Tab>("pods");
  const [overview, setOverview] = useState<ClusterOverview | null>(null);
  const [pods, setPods] = useState<PodInfo[]>([]);
  const [deployments, setDeployments] = useState<K8sDeploymentInfo[]>([]);
  const [services, setServices] = useState<K8sServiceInfo[]>([]);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    load();
    const interval = setInterval(load, 8000);
    return () => clearInterval(interval);
  }, []);

  async function load() {
    try {
      const [ov, p, d, s] = await Promise.all([
        api.get<ClusterOverview>("/kubernetes/overview"),
        api.get<PodInfo[]>("/kubernetes/pods"),
        api.get<K8sDeploymentInfo[]>("/kubernetes/deployments"),
        api.get<K8sServiceInfo[]>("/kubernetes/services"),
      ]);
      setOverview(ov.data);
      setPods(p.data);
      setDeployments(d.data);
      setServices(s.data);
      setUnavailable(false);
    } catch {
      setUnavailable(true);
    }
  }

  async function scale(name: string, delta: number) {
    const dep = deployments.find((d) => d.name === name);
    if (!dep) return;
    const replicas = Math.max(0, dep.replicas_desired + delta);
    await api.post(`/kubernetes/deployments/${name}/scale`, { replicas });
    load();
  }

  async function restart(name: string) {
    await api.post(`/kubernetes/deployments/${name}/restart`);
    load();
  }

  async function deleteDeployment(name: string) {
    if (!confirm(`Delete deployment "${name}"?`)) return;
    await api.delete(`/kubernetes/deployments/${name}`);
    load();
  }

  async function deletePod(name: string) {
    if (!confirm(`Delete pod "${name}"? It will be recreated if managed by a Deployment.`)) return;
    await api.delete(`/kubernetes/pods/${name}`);
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold">Kubernetes Cluster</h2>
        <p className="text-sm text-muted-foreground">Namespace: {overview?.namespace || "cloudforge-apps"}</p>
      </div>

      {unavailable && (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="flex items-center gap-3 py-4">
            <AlertTriangle className="h-5 w-5 text-warning" />
            <p className="text-sm">
              Could not reach the Kubernetes cluster. Make sure Minikube/Kind is running and your kubeconfig is set.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {[
          { label: "Nodes", value: overview?.nodes ?? "—" },
          { label: "Pods", value: `${overview?.running_pods ?? 0}/${overview?.total_pods ?? 0}` },
          { label: "Deployments", value: overview?.total_deployments ?? "—" },
          { label: "Services", value: overview?.total_services ?? "—" },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="pt-5">
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className="font-display text-xl font-semibold">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex gap-2 border-b border-border">
        {([
          { key: "pods", label: "Pods", icon: Boxes },
          { key: "deployments", label: "Deployments", icon: Server },
          { key: "services", label: "Services", icon: Network },
        ] as { key: Tab; label: string; icon: any }[]).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium ${
              tab === key ? "border-accent text-accent" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {tab === "pods" && (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Ready</th>
                  <th className="px-5 py-3">Restarts</th>
                  <th className="px-5 py-3">Node</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {pods.map((pod) => (
                  <tr key={pod.name} className="border-b border-border last:border-0">
                    <td className="px-5 py-3 font-mono text-xs">{pod.name}</td>
                    <td className="px-5 py-3">
                      <Badge variant={pod.status === "Running" ? "success" : pod.status === "Pending" ? "warning" : "danger"}>{pod.status}</Badge>
                    </td>
                    <td className="px-5 py-3">{pod.ready}</td>
                    <td className="px-5 py-3">{pod.restarts}</td>
                    <td className="px-5 py-3 text-muted-foreground">{pod.node || "—"}</td>
                    <td className="px-5 py-3 text-right">
                      <Button variant="ghost" size="sm" onClick={() => deletePod(pod.name)}>
                        <Trash2 className="h-3.5 w-3.5 text-danger" />
                      </Button>
                    </td>
                  </tr>
                ))}
                {pods.length === 0 && (
                  <tr><td colSpan={6} className="px-5 py-8 text-center text-muted-foreground">No pods running in this namespace.</td></tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {tab === "deployments" && (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Image</th>
                  <th className="px-5 py-3">Replicas</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {deployments.map((d) => (
                  <tr key={d.name} className="border-b border-border last:border-0">
                    <td className="px-5 py-3 font-mono text-xs">{d.name}</td>
                    <td className="px-5 py-3 truncate font-mono text-xs text-muted-foreground">{d.image}</td>
                    <td className="px-5 py-3">{d.replicas_ready}/{d.replicas_desired}</td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => scale(d.name, -1)} className="rounded p-1.5 hover:bg-muted"><Minus className="h-3.5 w-3.5" /></button>
                        <button onClick={() => scale(d.name, 1)} className="rounded p-1.5 hover:bg-muted"><Plus className="h-3.5 w-3.5" /></button>
                        <button onClick={() => restart(d.name)} className="rounded p-1.5 hover:bg-muted"><RotateCw className="h-3.5 w-3.5" /></button>
                        <button onClick={() => deleteDeployment(d.name)} className="rounded p-1.5 hover:bg-danger/10"><Trash2 className="h-3.5 w-3.5 text-danger" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {deployments.length === 0 && (
                  <tr><td colSpan={4} className="px-5 py-8 text-center text-muted-foreground">No deployments in this namespace.</td></tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {tab === "services" && (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Cluster IP</th>
                  <th className="px-5 py-3">Ports</th>
                  <th className="px-5 py-3">External URL</th>
                </tr>
              </thead>
              <tbody>
                {services.map((s) => (
                  <tr key={s.name} className="border-b border-border last:border-0">
                    <td className="px-5 py-3 font-mono text-xs">{s.name}</td>
                    <td className="px-5 py-3"><Badge variant="outline">{s.type}</Badge></td>
                    <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{s.cluster_ip}</td>
                    <td className="px-5 py-3 font-mono text-xs">{s.ports.join(", ")}</td>
                    <td className="px-5 py-3">
                      {s.external_url ? (
                        <a href={s.external_url} target="_blank" rel="noreferrer" className="text-accent hover:underline">
                          {s.external_url}
                        </a>
                      ) : "—"}
                    </td>
                  </tr>
                ))}
                {services.length === 0 && (
                  <tr><td colSpan={5} className="px-5 py-8 text-center text-muted-foreground">No services in this namespace.</td></tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
