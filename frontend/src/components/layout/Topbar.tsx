import { useEffect, useState } from "react";
import { Bell, Moon, Sun, LogOut, User as UserIcon } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { api } from "@/lib/api";
import type { AppNotification } from "@/types";
import { formatRelativeTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export function Topbar({ title }: { title: string }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function poll() {
      try {
        const { data } = await api.get<AppNotification[]>("/notifications");
        if (mounted) setNotifications(data);
      } catch {
        /* ignore — cluster/auth may not be ready yet */
      }
    }
    poll();
    const id = setInterval(poll, 15000);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  async function markAllRead() {
    await api.post("/notifications/read-all");
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }

  return (
    <header className="flex h-16 items-center justify-between border-b border-border bg-panel/60 px-6 backdrop-blur">
      <h1 className="font-display text-lg font-semibold">{title}</h1>

      <div className="flex items-center gap-2">
        <button
          onClick={toggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Toggle dark mode"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <div className="relative">
          <button
            onClick={() => setShowNotifs((s) => !s)}
            className="relative flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-accent" />
            )}
          </button>
          {showNotifs && (
            <div className="absolute right-0 top-11 z-20 w-80 rounded-lg border border-border bg-panel shadow-glow">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <span className="text-sm font-semibold">Notifications</span>
                <button onClick={markAllRead} className="text-xs text-accent hover:underline">
                  Mark all read
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 && (
                  <p className="px-4 py-6 text-center text-sm text-muted-foreground">You're all caught up.</p>
                )}
                {notifications.map((n) => (
                  <div key={n.id} className={`border-b border-border px-4 py-3 ${!n.is_read ? "bg-muted/40" : ""}`}>
                    <div className="mb-1 flex items-center gap-2">
                      <Badge variant={n.level === "error" ? "danger" : n.level === "success" ? "success" : n.level === "warning" ? "warning" : "default"}>
                        {n.level}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{formatRelativeTime(n.created_at)}</span>
                    </div>
                    <p className="text-sm font-medium">{n.title}</p>
                    <p className="text-xs text-muted-foreground">{n.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            onClick={() => setShowMenu((s) => !s)}
            className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {user?.full_name?.charAt(0).toUpperCase()}
            </div>
            <span className="hidden text-sm font-medium sm:inline">{user?.full_name}</span>
          </button>
          {showMenu && (
            <div className="absolute right-0 top-11 z-20 w-48 rounded-lg border border-border bg-panel shadow-glow">
              <div className="border-b border-border px-4 py-3">
                <p className="text-sm font-medium">{user?.full_name}</p>
                <p className="text-xs text-muted-foreground">{user?.email}</p>
                <Badge variant="outline" className="mt-1 capitalize">{user?.role}</Badge>
              </div>
              <button
                onClick={logout}
                className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-danger hover:bg-muted"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
