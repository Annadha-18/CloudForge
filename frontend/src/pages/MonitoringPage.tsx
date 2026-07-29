import { useEffect, useState } from "react";
import { AreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { Cpu, MemoryStick, HardDrive, Network, CheckCircle2, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import type { ResourceUsagePoint } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

interface HealthChecks {
  status: string;
  checks: Record<string, string>;
}

export default function MonitoringPage() {
  const [history, setHistory] = useState<(ResourceUsagePoint & { time: string })[]>([]);
  const [health, setHealth] = useState<HealthChecks | null>(null);

  useEffect(() => {
    load();
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, []);

  async function load() {
    const { data } = await api.get<ResourceUsagePoint>("/monitoring/usage");
    setHistory((prev) => [...prev.slice(-19), { ...data, time: new Date(data.timestamp).toLocaleTimeString() }]);
    const h = await api.get<HealthChecks>("/monitoring/health");
    setHealth(h.data);
  }

  const latest = history[history.length - 1];

  const metricCards = [
    { key: "cpu_percent", label: "CPU Usage", icon: Cpu, color: "hsl(var(--accent))" },
    { key: "memory_percent", label: "Memory Usage", icon: MemoryStick, color: "hsl(var(--primary))" },
    { key: "storage_percent", label: "Storage Usage", icon: HardDrive, color: "hsl(var(--success))" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold">Monitoring</h2>
        <p className="text-sm text-muted-foreground">Live resource usage across the cluster namespace, sourced from Prometheus.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {metricCards.map((m) => (
          <Card key={m.key}>
            <CardContent className="pt-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{m.label}</span>
                <m.icon className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="mb-2 font-display text-2xl font-semibold">
                {latest ? (latest as any)[m.key].toFixed(1) : "0.0"}%
              </p>
              <Progress value={latest ? (latest as any)[m.key] : 0} colorClass="bg-accent" />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>CPU & Memory Over Time</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="time" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} unit="%" />
                <Tooltip contentStyle={{ background: "hsl(var(--panel))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="cpu_percent" name="CPU %" stroke="hsl(var(--accent))" fill="hsl(var(--accent) / 0.15)" strokeWidth={2} />
                <Area type="monotone" dataKey="memory_percent" name="Memory %" stroke="hsl(var(--primary))" fill="hsl(var(--primary) / 0.1)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Network Throughput</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="time" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} unit="kb/s" />
                <Tooltip contentStyle={{ background: "hsl(var(--panel))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="network_in_kbps" name="In (KB/s)" stroke="hsl(var(--success))" fill="hsl(var(--success) / 0.12)" strokeWidth={2} />
                <Area type="monotone" dataKey="network_out_kbps" name="Out (KB/s)" stroke="hsl(var(--warning))" fill="hsl(var(--warning) / 0.12)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
            <Network className="h-3.5 w-3.5" /> Aggregated pod-to-pod and ingress traffic in the CloudForge namespace
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>System Health Checks</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {health && Object.entries(health.checks).map(([name, status]) => (
            <div key={name} className="flex items-center gap-2 rounded-md border border-border p-3">
              {status === "healthy" ? (
                <CheckCircle2 className="h-4 w-4 text-success" />
              ) : (
                <XCircle className="h-4 w-4 text-danger" />
              )}
              <div>
                <p className="text-sm font-medium capitalize">{name}</p>
                <p className="text-xs capitalize text-muted-foreground">{status}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
