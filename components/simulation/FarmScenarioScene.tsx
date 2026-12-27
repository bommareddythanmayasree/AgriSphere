"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, CloudRain, Droplets, Sun } from "lucide-react";
import { CropSimProfile, resolveCropSimProfile } from "@/lib/simulation/cropProfiles";
import { DailyWaterState } from "@/lib/simulation/timeline";
import { localizeCropName } from "@/lib/i18n";

interface FarmScenarioSceneProps {
  day: DailyWaterState;
  isPaddy: boolean;
  cropName: string;
  cropProfile?: CropSimProfile;
  growthStage: string;
  scenarioTitle: string;
  scenarioTag: string;
  accent?: "baseline" | "alternative";
  hudAlign?: "both" | "left" | "right";
  language: "en" | "te";
  compact?: boolean;
}

export function FarmScenarioScene({
  day,
  isPaddy,
  cropName,
  cropProfile,
  growthStage,
  scenarioTitle,
  scenarioTag,
  accent = "baseline",
  hudAlign = "both",
  language,
  compact = false,
}: FarmScenarioSceneProps) {
  const isTe = language === "te";
  const profile = cropProfile ?? resolveCropSimProfile(cropName);
  const imgSrc = profile.imageSrc;
  const effectiveIsPaddy = day.isPaddy;

  const hasRain = day.rainMm >= 2;
  const isHeavyRain = day.rainMm >= 18;
  const isHot = day.et0Mm >= 5.5 && !hasRain;
  const isStressed = day.stressState === "water_stress";

  const photoFilter = isStressed
    ? "saturate(0.84) brightness(1.03) sepia(0.10)"
    : isHeavyRain
    ? "saturate(0.92) brightness(0.88) contrast(1.03)"
    : isHot
    ? "saturate(0.96) brightness(1.05) sepia(0.06)"
    : "saturate(1.04) brightness(1.0)";

  const waterMirrorOpacity = effectiveIsPaddy
    ? Math.min(0.46, (Math.max(0, day.standingWaterMm) / 70) * 0.44)
    : 0;

  const statusMeta =
    day.stressState === "water_stress"
      ? {
          icon: AlertTriangle,
          cls: "bg-amber-600/92 text-white",
          label: isTe ? "నీటి ఒత్తిడి ప్రమాదం" : "Water Stress Risk",
        }
      : day.stressState === "waterlogged"
      ? {
          icon: CloudRain,
          cls: "bg-sky-700/92 text-white",
          label: isTe ? "అధిక నీరు / నిల్వ" : "High Water / Drainage",
        }
      : day.stressState === "watch"
      ? {
          icon: AlertTriangle,
          cls: "bg-amber-500/92 text-white",
          label: isTe ? "తేమ గమనించండి" : "Monitor Moisture",
        }
      : {
          icon: CheckCircle2,
          cls: "bg-emerald-700/92 text-white",
          label: isTe ? "స్థిరమైన పరిస్థితి" : "Favorable Balance",
        };
  const StatusIcon = statusMeta.icon;

  return (
    <div
      className={
        hudAlign === "both"
          ? "overflow-hidden rounded-2xl border border-emerald-950/10 bg-[#faf9f5] shadow-sm"
          : ""
      }
    >
      <div
        className={`relative w-full overflow-hidden bg-emerald-950 select-none ${
          compact ? "h-[225px] sm:h-[260px]" : "h-[300px] sm:h-[360px]"
        } ${hudAlign !== "both" ? "rounded-2xl" : ""}`}
      >
        {/* Crop-specific photorealistic base field photograph */}
        <img
          key={imgSrc}
          src={imgSrc}
          alt={`${localizeCropName(day.cropName || cropName, language)} agricultural field scenario`}
          className="absolute inset-0 h-full w-full object-cover object-center transition-[filter] duration-700 ease-out"
          style={{ filter: photoFilter }}
        />

        {/* Natural sunlit top/bottom readability vignette */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(6,32,20,0.52) 0%, rgba(6,32,20,0.06) 34%, rgba(6,32,20,0.08) 65%, rgba(6,32,20,0.72) 100%)",
          }}
        />

        {/* Paddy standing-water reflective mirror overlay scaled by modeled standingWaterMm */}
        {effectiveIsPaddy && waterMirrorOpacity > 0.02 && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 transition-opacity duration-700 ease-out"
            style={{
              height: `${Math.min(54, 24 + (day.standingWaterMm / 100) * 30)}%`,
              opacity: waterMirrorOpacity,
              background:
                "linear-gradient(180deg, rgba(186,230,253,0.08) 0%, rgba(125,211,252,0.52) 55%, rgba(14,116,144,0.68) 100%)",
            }}
          >
            <div
              className="sim-animate-sheen h-full w-[65%] mx-auto"
              style={{
                background:
                  "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(224,242,254,0.65) 50%, rgba(255,255,255,0) 100%)",
              }}
            />
          </div>
        )}

        {/* Animated irrigation channel flow ribbon (STRICTLY shown when irrigation runs on this day) */}
        {day.isIrrigating && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 w-[26%] h-[68%] origin-bottom"
            style={{
              clipPath: effectiveIsPaddy
                ? "polygon(78% 0%, 88% 0%, 72% 28%, 48% 58%, 34% 100%, 4% 100%, 24% 55%, 58% 22%)"
                : "polygon(12% 10%, 19% 10%, 34% 100%, 2% 100%)",
            }}
          >
            <div
              className="sim-animate-channel h-full w-full opacity-70"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(180deg, rgba(125,211,252,0.55) 0%, rgba(224,242,254,0.88) 20%, rgba(14,165,233,0.48) 44%, rgba(125,211,252,0.55) 100%)",
              }}
            />
          </div>
        )}

        {/* Rain streaks ONLY when daily rainfall >= 2 mm */}
        {hasRain && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {[8, 18, 29, 41, 53, 64, 76, 88].map((leftPct, idx) => (
              <span
                key={leftPct}
                className="sim-animate-rain absolute top-0 w-[1.5px] h-10 rounded-full bg-sky-100/75"
                style={{
                  left: `${leftPct}%`,
                  animationDelay: `${(idx * 0.14).toFixed(2)}s`,
                }}
              />
            ))}
          </div>
        )}

        {/* Warm high-evaporation sun sheen ONLY when ET0 >= 5.5 and no rain */}
        {isHot && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 h-48 w-48 rounded-full opacity-55"
            style={{
              background:
                "radial-gradient(circle, rgba(254,240,138,0.68) 0%, rgba(251,191,36,0.18) 50%, rgba(255,255,255,0) 75%)",
            }}
          />
        )}

        {/* Top HUD (split-aware so labels never overlap!) */}
        <div
          className={`relative z-10 flex flex-wrap items-start gap-2 p-3.5 ${
            hudAlign === "right" ? "justify-end text-right" : "justify-between"
          }`}
        >
          <div className={`flex flex-col gap-1 ${hudAlign === "right" ? "items-end" : ""}`}>
            <span
              className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider shadow ${
                accent === "baseline"
                  ? "bg-emerald-950/85 text-lime-200 border border-lime-200/30"
                  : "bg-white/90 text-forest-950 border border-white"
              }`}
            >
              {scenarioTag}
            </span>
            <h3 className="text-sm sm:text-base font-bold text-white drop-shadow">
              {scenarioTitle}
            </h3>
            {!profile.hasDedicatedPhoto && (
              <span className="inline-flex w-fit rounded-full bg-black/50 px-2 py-0.5 text-[9.5px] font-semibold text-amber-200">
                Neutral legume canopy photo
              </span>
            )}
          </div>

          {hudAlign !== "right" && (
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {day.isIrrigating && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-600/90 px-2.5 py-1 text-[10px] font-bold text-white shadow backdrop-blur-sm">
                  <Droplets className="h-3 w-3" />
                  {isTe ? "నీరు ప్రవహిస్తోంది" : `Irrigating +${day.irrigationAppliedMm} mm`}
                </span>
              )}
              {hasRain && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-1 text-[10px] font-bold text-sky-200 shadow backdrop-blur-sm">
                  <CloudRain className="h-3 w-3" />
                  {day.rainMm} mm
                </span>
              )}
              {isHot && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-900/75 px-2.5 py-1 text-[10px] font-bold text-amber-200 shadow backdrop-blur-sm">
                  <Sun className="h-3 w-3" />
                  ET₀ {day.et0Mm}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Bottom HUD */}
        <div
          className={`absolute bottom-0 inset-x-0 z-10 p-3.5 flex flex-wrap items-end gap-2 ${
            hudAlign === "right"
              ? "justify-end"
              : hudAlign === "left"
              ? "justify-start"
              : "justify-between"
          }`}
        >
          {hudAlign !== "right" && (
            <div className="space-y-1">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold shadow ${statusMeta.cls}`}
              >
                <StatusIcon className="h-3.5 w-3.5" />
                {statusMeta.label}
                {hudAlign === "left" && (
                  <span className="ml-1 opacity-90 tabular-nums">
                    · {effectiveIsPaddy ? `${Math.round(day.standingWaterMm)} mm` : `~${day.rootZonePct}%`}
                  </span>
                )}
              </span>
            </div>
          )}

          {hudAlign !== "left" && (
            <div className="rounded-xl bg-black/45 backdrop-blur-md border border-white/20 px-3 py-1.5 text-right text-white">
              <div className="text-[10px] uppercase tracking-wider text-emerald-100/80">
                {effectiveIsPaddy
                  ? isTe ? "నీటి మట్టం" : "Field depth"
                  : `${localizeCropName(day.cropName || cropName, language)} · ${growthStage}`}
              </div>
              <div className="text-sm font-bold tabular-nums">
                {effectiveIsPaddy
                  ? `${Math.round(day.standingWaterMm)} mm`
                  : `~${day.rootZonePct}% ${isTe ? "తేమ" : "soil"}`}
              </div>
            </div>
          )}
        </div>
      </div>

      {hudAlign === "both" && (
        <div className="px-3.5 py-2.5 border-t border-emerald-950/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-forest-900/85 leading-snug">
            {isTe ? day.noteTe : day.noteEn}
          </span>
          <span className="text-[10px] font-bold text-emerald-800 shrink-0 tabular-nums">
            Kc {day.kc} · ~{day.rootDepthCm} cm
          </span>
        </div>
      )}
    </div>
  );
}
