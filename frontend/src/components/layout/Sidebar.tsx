import { NavLink } from "react-router-dom";
import {
  LayoutDashboard, FolderGit2, Rocket, Boxes, Activity, BarChart3, Settings, Flame,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/projects", label: "Projects", icon: FolderGit2 },
  { to: "/kubernetes", label: "Kubernetes", icon: Boxes },
  { to: "/monitoring", label: "Monitoring", icon: Activity },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
];

export function Sidebar() {
  const { user } = useAuth();
  return (
    <aside className="hidden w-60 flex-col border-r border-border bg-panel md:flex">
      <div className="flex items-center gap-2 px-5 py-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-accent/15 text-accent">
          <Flame className="h-5 w-5" strokeWidth={2.5} />
        </div>
        <span className="font-display text-lg font-semibold tracking-tight">CloudForge</span>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-accent/12 text-accent"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )
            }
          >
            <Icon className="h-4 w-4" />
            {label}
          </NavLink>
        ))}
        {user?.role === "admin" && (
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isActive ? "bg-accent/12 text-accent" : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )
            }
          >
            <Settings className="h-4 w-4" />
            Admin Settings
          </NavLink>
        )}
      </nav>

      <div className="border-t border-border p-4">
        <div className="flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          <Rocket className="h-3.5 w-3.5 text-accent" />
          <span>Cluster: minikube</span>
        </div>
      </div>
    </aside>
  );
}
