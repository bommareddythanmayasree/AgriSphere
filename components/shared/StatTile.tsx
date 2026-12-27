import React from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatTileProps {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: "default" | "positive" | "caution";
  className?: string;
}

export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  className,
}: StatTileProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(20,44,32,0.03)] flex flex-col justify-between gap-2",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <div
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-md border",
            tone === "positive"
              ? "border-forest-200 bg-forest-50 text-forest-700"
              : tone === "caution"
              ? "border-amber-200 bg-amber-50 text-amber-700"
              : "border-sage-200 bg-sage-50 text-sage-700"
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </div>
      </div>
      <div>
        <div className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
          {value}
        </div>
        {hint && (
          <p className="mt-1 text-[11px] text-muted-foreground truncate">{hint}</p>
        )}
      </div>
    </div>
  );
}
