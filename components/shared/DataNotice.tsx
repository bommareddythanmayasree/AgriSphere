import React from "react";
import { AlertTriangle, Info, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

interface DataNoticeProps {
  tone?: "info" | "warning" | "unavailable";
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function DataNotice({ tone = "info", title, children, className }: DataNoticeProps) {
  const styles = {
    info: "border-sage-200 bg-sage-50/80 text-sage-900",
    warning: "border-amber-200 bg-amber-50/90 text-amber-950",
    unavailable: "border-earth-300 bg-earth-100/90 text-earth-900",
  }[tone];

  const Icon =
    tone === "warning" ? AlertTriangle : tone === "unavailable" ? ShieldAlert : Info;
  const iconColor =
    tone === "warning"
      ? "text-amber-700"
      : tone === "unavailable"
      ? "text-earth-700"
      : "text-forest-700";

  return (
    <div
      role="note"
      className={cn(
        "flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed",
        styles,
        className
      )}
    >
      <Icon className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", iconColor)} />
      <div className="min-w-0">
        {title && <span className="font-semibold mr-1">{title}</span>}
        <span className="opacity-90">{children}</span>
      </div>
    </div>
  );
}
