import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export const STATUS_COLORS: Record<string, string> = {
  pending: "text-muted-foreground",
  analyzing: "text-primary",
  building: "text-accent",
  pushing: "text-accent",
  deploying: "text-accent",
  running: "text-success",
  failed: "text-danger",
  stopped: "text-muted-foreground",
};

export const FRAMEWORK_LABELS: Record<string, string> = {
  react: "React",
  nextjs: "Next.js",
  vue: "Vue",
  angular: "Angular",
  static_html: "Static HTML",
  node: "Node.js",
  express: "Express",
  python: "Python",
  flask: "Flask",
  fastapi: "FastAPI",
  django: "Django",
  unknown: "Unknown",
};
