import { useEffect, useState } from "react";
import { Shield, UserX, Crown } from "lucide-react";
import { api } from "@/lib/api";
import type { User } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function SettingsPage() {
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    load();
  }, []);

  function load() {
    api.get<User[]>("/users").then((res) => setUsers(res.data));
  }

  async function promote(id: string) {
    await api.patch(`/users/${id}/role?role=admin`);
    load();
  }

  async function deactivate(id: string) {
    if (!confirm("Deactivate this user's account?")) return;
    await api.patch(`/users/${id}/deactivate`);
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold">Admin Settings</h2>
        <p className="text-sm text-muted-foreground">Manage user roles and access across the platform.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Users</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Email</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-border last:border-0">
                  <td className="px-5 py-3 font-medium">{u.full_name}</td>
                  <td className="px-5 py-3 text-muted-foreground">{u.email}</td>
                  <td className="px-5 py-3">
                    <Badge variant={u.role === "admin" ? "accent" : "outline"} className="capitalize">
                      {u.role === "admin" && <Crown className="h-3 w-3" />} {u.role}
                    </Badge>
                  </td>
                  <td className="px-5 py-3">
                    <Badge variant={u.is_active ? "success" : "danger"}>{u.is_active ? "Active" : "Deactivated"}</Badge>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      {u.role !== "admin" && (
                        <Button variant="outline" size="sm" onClick={() => promote(u.id)}>
                          <Shield className="h-3.5 w-3.5" /> Make Admin
                        </Button>
                      )}
                      {u.is_active && (
                        <Button variant="destructive" size="sm" onClick={() => deactivate(u.id)}>
                          <UserX className="h-3.5 w-3.5" /> Deactivate
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
