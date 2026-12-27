"use client";

import React from "react";
import { Check } from "lucide-react";
import { getCropLifecycle } from "@/lib/agronomy/engine";
import { cn } from "@/lib/utils";
import { AppLanguage, GrowthStage } from "@/types";

export function CropIllustration({ cropName, className }: { cropName?: string; className?: string }) {
  const key = (cropName ?? "").toLowerCase();

  if (key.includes("cotton")) {
    return (
      <svg viewBox="0 0 80 80" className={cn("h-14 w-14", className)} aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#edf4ee" />
        <path d="M40 66V38" stroke="#2d5f43" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M40 50c-10-1-16-8-16-14 8 0 14 5 16 14Z" fill="#4f8261" />
        <path d="M40 48c10-1 16-8 16-14-8 0-14 5-16 14Z" fill="#3a6e4e" />
        <circle cx="32" cy="27" r="8" fill="#ffffff" stroke="#d9d5cb" strokeWidth="1.5" />
        <circle cx="48" cy="27" r="8" fill="#ffffff" stroke="#d9d5cb" strokeWidth="1.5" />
        <circle cx="40" cy="21" r="9.5" fill="#fdfcf9" stroke="#d9d5cb" strokeWidth="1.5" />
        <path d="M32 34c3 3 13 3 16 0" stroke="#755a3b" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      </svg>
    );
  }

  if (key.includes("wheat")) {
    return (
      <svg viewBox="0 0 80 80" className={cn("h-14 w-14", className)} aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#f7f2e3" />
        <path d="M40 66V20" stroke="#8a6c28" strokeWidth="3" strokeLinecap="round" />
        {[26, 34, 42, 50].map((y) => (
          <React.Fragment key={y}>
            <ellipse cx="32" cy={y} rx="7" ry="3.8" transform={`rotate(-32 32 ${y})`} fill="#cf9f3c" />
            <ellipse cx="48" cy={y} rx="7" ry="3.8" transform={`rotate(32 48 ${y})`} fill="#b9892a" />
          </React.Fragment>
        ))}
        <ellipse cx="40" cy="18" rx="4" ry="7" fill="#d9b04c" />
      </svg>
    );
  }

  if (key.includes("rice") || key.includes("paddy")) {
    return (
      <svg viewBox="0 0 80 80" className={cn("h-14 w-14", className)} aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#ebf3ec" />
        <path d="M32 64c0-18 6-34 22-40" stroke="#4f8252" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M26 64c-2-16 2-28 10-38" stroke="#366840" strokeWidth="3" strokeLinecap="round" fill="none" />
        <ellipse cx="49" cy="28" rx="5.5" ry="3" transform="rotate(20 49 28)" fill="#d6b14b" />
        <ellipse cx="55" cy="36" rx="5.5" ry="3" transform="rotate(35 55 36)" fill="#c9a03d" />
        <ellipse cx="58" cy="45" rx="5" ry="2.8" transform="rotate(45 58 45)" fill="#d6b14b" />
      </svg>
    );
  }

  if (key.includes("onion")) {
    return (
      <svg viewBox="0 0 80 80" className={cn("h-14 w-14", className)} aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#f6eff1" />
        <path d="M37 31c-2-9-4-14-4-18M43 31c2-9 4-14 4-18M40 31V11" stroke="#487c4f" strokeWidth="3" strokeLinecap="round" />
        <path d="M40 28c11 4 17 13 17 21 0 9-7.6 15-17 15S23 58 23 49c0-8 6-17 17-21Z" fill="#9f4e6d" />
        <path d="M40 29c6 4 9 12 9 20s-3 14-9 14" stroke="#b96d89" strokeWidth="2.5" fill="none" />
      </svg>
    );
  }

  if (key.includes("mustard")) {
    return (
      <svg viewBox="0 0 80 80" className={cn("h-14 w-14", className)} aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#f8f5e1" />
        <path d="M40 66V30M40 48L26 36M40 46L54 34" stroke="#3f7348" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="40" cy="24" r="6" fill="#e5ba24" />
        <circle cx="25" cy="34" r="5" fill="#d9ab18" />
        <circle cx="55" cy="32" r="5" fill="#eab922" />
        <circle cx="33" cy="29" r="4" fill="#f0ca3b" />
        <circle cx="48" cy="28" r="4" fill="#f0ca3b" />
      </svg>
    );
  }

  // Friendly default green seedling
  return (
    <svg viewBox="0 0 80 80" className={cn("h-14 w-14", className)} aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#eaf3eb" />
      <ellipse cx="40" cy="60" rx="20" ry="5.5" fill="#b8a17d" />
      <path d="M40 58V34" stroke="#2d5f43" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M40 40C28 40 22 30 24 22c10 0 16 7 16 18Z" fill="#4f885f" />
      <path d="M40 36c12 0 18-10 16-18-10 0-16 7-16 18Z" fill="#2f6b47" />
    </svg>
  );
}

export function WeatherIllustration({ condition, className }: { condition: string; className?: string }) {
  const c = condition.toLowerCase();
  const isRain = c.includes("rain") || c.includes("shower");
  const isCloud = c.includes("cloud") || c.includes("overcast");

  if (isRain) {
    return (
      <svg viewBox="0 0 96 76" className={cn("h-16 w-20", className)} aria-hidden="true">
        <g className="animate-gentle-drift">
          <path d="M26 42h44a14 14 0 0 0 2-27.8A18 18 0 0 0 38 12a15 15 0 0 0-12 30Z" fill="#c7d5dc" />
          <path d="M22 44h44a12 12 0 0 0 1.5-23.8A15 15 0 0 0 39 18a13 13 0 0 0-17 26Z" fill="#e6eef2" />
        </g>
        <g stroke="#2d7ea8" strokeWidth="3" strokeLinecap="round" className="animate-rain-fall">
          <line x1="34" y1="50" x2="31" y2="62" />
          <line x1="48" y1="52" x2="45" y2="64" />
          <line x1="62" y1="50" x2="59" y2="62" />
        </g>
      </svg>
    );
  }

  if (isCloud) {
    return (
      <svg viewBox="0 0 96 76" className={cn("h-16 w-20", className)} aria-hidden="true">
        <circle cx="34" cy="28" r="15" fill="#e9b842" className="animate-gentle-float" />
        <g className="animate-gentle-drift">
          <path d="M28 52h44a13 13 0 0 0 1.5-25.8A16 16 0 0 0 43 22a14 14 0 0 0-15 30Z" fill="#eef2f0" stroke="#d5ddd8" strokeWidth="1.5" />
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 96 76" className={cn("h-16 w-20", className)} aria-hidden="true">
      <g className="animate-gentle-float">
        <circle cx="48" cy="38" r="17" fill="#ebba3d" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <line
            key={deg}
            x1="48"
            y1="11"
            x2="48"
            y2="16"
            stroke="#e0a927"
            strokeWidth="3.5"
            strokeLinecap="round"
            transform={`rotate(${deg} 48 38)`}
          />
        ))}
      </g>
    </svg>
  );
}

export function SoilMoistureVessel({ percent, label }: { percent: number; label: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const fillColor = clamped < 45 ? "#d08a24" : "#2f7da3";
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-28 w-20 overflow-hidden rounded-2xl border-2 border-earth-300 bg-earth-100 shadow-inner">
        <div
          className="absolute inset-x-0 bottom-0 transition-all duration-700"
          style={{ height: `${clamped}%`, backgroundColor: fillColor, opacity: 0.85 }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="rounded-full bg-white/90 px-2 py-0.5 text-sm font-bold tabular-nums text-foreground shadow-sm">
            {clamped}%
          </span>
        </div>
      </div>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
    </div>
  );
}

const SIX_STAGES: GrowthStage[] = [
  "Sowing",
  "Germination",
  "Vegetative",
  "Flowering",
  "Grain Filling",
  "Harvest",
];

function getStageIndex(stage?: GrowthStage): number {
  if (!stage) return -1;
  if (stage === "Land Prep") return 0;
  if (stage === "Maturity") return 4;
  return SIX_STAGES.indexOf(stage);
}

export function CropLifecycleBar({
  currentStage,
  cropName,
  language,
}: {
  currentStage?: GrowthStage;
  cropName?: string;
  language: AppLanguage;
}) {
  const spec = getCropLifecycle(cropName);
  const stages = spec.stages;
  const currentIdx = stages.findIndex((s) => s.stage === currentStage);

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className="grid grid-cols-7 gap-1 min-w-[440px]">
        {stages.map((item, idx) => {
          const isDone = currentIdx > idx;
          const isCurrent = currentIdx === idx;
          return (
            <div key={item.stage} className="flex flex-col items-center text-center gap-1.5 relative">
              {idx < stages.length - 1 && (
                <div
                  className={cn(
                    "absolute top-5 left-[56%] right-[-44%] h-1 rounded-full",
                    isDone ? "bg-forest-600" : "bg-earth-200"
                  )}
                  aria-hidden="true"
                />
              )}
              <div
                className={cn(
                  "relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all",
                  isCurrent
                    ? "border-forest-700 bg-forest-700 text-white shadow-md scale-105"
                    : isDone
                    ? "border-forest-600 bg-forest-100 text-forest-800"
                    : "border-earth-300 bg-card text-muted-foreground"
                )}
              >
                {isDone ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <StageMiniIcon index={Math.min(idx, 5)} active={isCurrent} />
                )}
              </div>
              <span
                className={cn(
                  "text-[10px] sm:text-[11px] leading-tight px-0.5",
                  isCurrent
                    ? "font-bold text-forest-900"
                    : isDone
                    ? "font-medium text-forest-800"
                    : "text-muted-foreground"
                )}
              >
                {language === "te" ? item.labelTe : item.labelEn}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StageMiniIcon({ index, active }: { index: number; active: boolean }) {
  const c = active ? "#ffffff" : "#5a685c";
  if (index === 0) {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={c} strokeWidth="2">
        <circle cx="12" cy="14" r="3" fill={c} />
        <path d="M5 19h14" strokeLinecap="round" />
      </svg>
    );
  }
  if (index === 1) {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round">
        <path d="M12 19v-7" />
        <path d="M12 12c-3 0-5-2-5-4 3 0 5 2 5 4Z" fill={c} />
      </svg>
    );
  }
  if (index === 2) {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round">
        <path d="M12 20V8" />
        <path d="M12 14c-4 0-6-3-6-5 4 0 6 2 6 5ZM12 11c4 0 6-3 6-5-4 0-6 2-6 5Z" fill={c} />
      </svg>
    );
  }
  if (index === 3) {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={c} strokeWidth="2">
        <circle cx="12" cy="9" r="3" fill={c} />
        <path d="M12 12v8M8 16h8" strokeLinecap="round" />
      </svg>
    );
  }
  if (index === 4) {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={c} strokeWidth="2">
        <ellipse cx="12" cy="11" rx="4.5" ry="6" fill={c} />
        <path d="M12 17v4" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 14h14l-1.5 6h-11L5 14Z" />
      <path d="M8 10l4-5 4 5" />
    </svg>
  );
}
