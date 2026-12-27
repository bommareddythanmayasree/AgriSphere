import React from "react";
import { Badge } from "@/components/ui/badge";
import { CropCondition } from "@/types";

export function ConditionBadge({ condition }: { condition: CropCondition }) {
  const variant =
    condition === "Healthy"
      ? "success"
      : condition === "Watch"
      ? "warning"
      : condition === "Stress"
      ? "danger"
      : "muted";

  const dotColor =
    condition === "Healthy"
      ? "bg-forest-600"
      : condition === "Watch"
      ? "bg-amber-600"
      : condition === "Stress"
      ? "bg-red-600"
      : "bg-stone-400";

  return (
    <Badge variant={variant}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
      {condition}
    </Badge>
  );
}
