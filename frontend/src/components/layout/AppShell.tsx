import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

const TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/projects": "Projects",
  "/kubernetes": "Kubernetes Cluster",
  "/monitoring": "Monitoring",
  "/analytics": "Analytics",
  "/settings": "Admin Settings",
};

function titleFor(pathname: string): string {
  if (TITLES[pathname]) return TITLES[pathname];
  if (pathname.startsWith("/projects/")) return "Project Details";
  if (pathname.startsWith("/deployments/")) return "Deployment";
  return "CloudForge";
}

export function AppShell() {
  const location = useLocation();
  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar title={titleFor(location.pathname)} />
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
