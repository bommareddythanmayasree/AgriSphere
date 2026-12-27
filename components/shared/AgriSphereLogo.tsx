import React from "react";
import { cn } from "@/lib/utils";

export function AgriSphereLogo({ collapsed = false, className }: { collapsed?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 21c4.97 0 9-4.03 9-9 0-4.47-3.27-8.18-7.54-8.88" />
          <path d="M3 12c0 4.97 4.03 9 9 9" />
          <path d="M12 21V9" />
          <path d="M12 13c-3.5 0-6-2.5-6-6 3.5 0 6 2.5 6 6Z" />
          <path d="M12 9c0-3 2.5-5.5 5.5-5.5 0 3-2.5 5.5-5.5 5.5Z" />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex flex-col leading-none">
          <span className="text-[15px] font-semibold tracking-tight text-foreground">
            AgriSphere
          </span>
          <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
            Farmer Workspace
          </span>
        </div>
      )}
    </div>
  );
}
