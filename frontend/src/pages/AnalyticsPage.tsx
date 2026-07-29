import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid, PieChart, Pie, Cell } from "recharts";
import { api } from "@/lib/api";
import type { AnalyticsSummary } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FRAMEWORK_LABELS } from "@/lib/utils";

const PIE_COLORS = ["hsl(21 92% 58%)", "hsl(205 60% 55%)", "hsl(165 72% 45%)", "hsl(38 92% 58%)", "hsl(355 82% 62%)", "hsl(270 60% 65%)"];

export default function AnalyticsPage() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);

  useEffect(() => {
    api.get<AnalyticsSummary>("/analytics/summary").then((res) => setSummary(res.data));
  }, []);

  if (!summary) return <p className="text-sm text-muted-foreground">Loading analytics...</p>;

  const successRate = summary.total_deployments
    ? Math.round((summary.running_deployments / summary.total_deployments) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold">Analytics</h2>
        <p className="text-sm text-muted-foreground">Deployment trends and platform usage across your projects.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-5">
            <p className="text-sm text-muted-foreground">Deployment success rate</p>
            <p className="font-display text-3xl font-semibold text-success">{successRate}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-sm text-muted-foreground">Total deployments</p>
            <p className="font-display text-3xl font-semibold">{summary.total_deployments}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-sm text-muted-foreground">Active projects</p>
            <p className="font-display text-3xl font-semibold">{summary.total_projects}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Deployments — Last 7 Days</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.deployments_last_7_days}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} allowDecimals={false} />
                <Tooltip contentStyle={{ background: "hsl(var(--panel))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" name="Deployments" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Framework Distribution</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={summary.framework_breakdown}
                  dataKey="count"
                  nameKey="framework"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={(entry) => FRAMEWORK_LABELS[entry.framework] || entry.framework}
                >
                  {summary.framework_breakdown.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: "hsl(var(--panel))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          {summary.framework_breakdown.length === 0 && (
            <p className="text-center text-sm text-muted-foreground">No project data yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
