import { cn } from "@/lib/utils";

export function Progress({ value, className, colorClass }: { value: number; className?: string; colorClass?: string }) {
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div
        className={cn("h-full rounded-full transition-all duration-500", colorClass || "bg-accent")}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
