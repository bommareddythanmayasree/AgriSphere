"use client";

import React, { useRef, useState } from "react";
import { Columns2, MoveHorizontal } from "lucide-react";
import { FarmScenarioScene } from "@/components/simulation/FarmScenarioScene";
import { CropSimProfile } from "@/lib/simulation/cropProfiles";
import { DailyWaterState } from "@/lib/simulation/timeline";

interface ScenarioComparisonStageProps {
  baselineDay: DailyWaterState;
  alternativeDay: DailyWaterState;
  isPaddy: boolean;
  cropName: string;
  baselineProfile?: CropSimProfile;
  alternativeProfile?: CropSimProfile;
  growthStage: string;
  baselineTitle: string;
  alternativeTitle: string;
  language: "en" | "te";
}

export function ScenarioComparisonStage({
  baselineDay,
  alternativeDay,
  isPaddy,
  cropName,
  baselineProfile,
  alternativeProfile,
  growthStage,
  baselineTitle,
  alternativeTitle,
  language,
}: ScenarioComparisonStageProps) {
  const isTe = language === "te";
  const [viewMode, setViewMode] = useState<"side" | "split">("side");
  const [splitPct, setSplitPct] = useState(50);
  const trackRef = useRef<HTMLDivElement | null>(null);

  function updateSplitFromClientX(clientX: number) {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(rect.width, 1)) * 100;
    setSplitPct(Math.max(8, Math.min(92, Math.round(pct))));
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold text-forest-900/80">
          {isTe
            ? `రోజు ${baselineDay.dayIndex} (${baselineDay.dayLabel}) · ఒకే కెమెరా కోణం, ఒకే స్కేల్`
            : `${baselineDay.dayLabel} (Day ${baselineDay.dayIndex}) · Same camera angle, same scale`}
        </div>

        <div className="inline-flex rounded-full border border-emerald-900/15 bg-white/80 p-0.5 text-xs shadow-sm">
          <button
            type="button"
            onClick={() => setViewMode("side")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold transition ${
              viewMode === "side"
                ? "bg-forest-800 text-white shadow-sm"
                : "text-forest-900 hover:bg-emerald-50"
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            {isTe ? "పక్కపక్కనే" : "Side by Side"}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("split")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold transition ${
              viewMode === "split"
                ? "bg-forest-800 text-white shadow-sm"
                : "text-forest-900 hover:bg-emerald-50"
            }`}
          >
            <MoveHorizontal className="h-3.5 w-3.5" />
            {isTe ? "స్లైడర్ పోలిక" : "Split Slider"}
          </button>
        </div>
      </div>

      {viewMode === "side" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <FarmScenarioScene
            day={baselineDay}
            isPaddy={baselineDay.isPaddy}
            cropName={baselineDay.cropName || cropName}
            cropProfile={baselineProfile}
            growthStage={growthStage}
            scenarioTitle={baselineTitle}
            scenarioTag={isTe ? "సందర్భం A · స్థిరం" : "Scenario A · Baseline"}
            accent="baseline"
            hudAlign="both"
            language={language}
            compact
          />
          <FarmScenarioScene
            day={alternativeDay}
            isPaddy={alternativeDay.isPaddy ?? isPaddy}
            cropName={alternativeDay.cropName || cropName}
            cropProfile={alternativeProfile}
            growthStage={growthStage}
            scenarioTitle={alternativeTitle}
            scenarioTag={isTe ? "సందర్భం B · మార్పు" : "Scenario B · What-If"}
            accent="alternative"
            hudAlign="both"
            language={language}
            compact
          />
        </div>
      ) : (
        <div
          ref={trackRef}
          className="relative rounded-2xl overflow-hidden shadow-md cursor-ew-resize touch-none"
          onPointerDown={(e) => {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            updateSplitFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (e.buttons !== 1) return;
            updateSplitFromClientX(e.clientX);
          }}
        >
          <FarmScenarioScene
            day={alternativeDay}
            isPaddy={alternativeDay.isPaddy ?? isPaddy}
            cropName={alternativeDay.cropName || cropName}
            cropProfile={alternativeProfile}
            growthStage={growthStage}
            scenarioTitle={alternativeTitle}
            scenarioTag={isTe ? "సందర్భం B · మార్పు" : "Scenario B · What-If"}
            accent="alternative"
            hudAlign="right"
            language={language}
          />

          <div
            className="pointer-events-none absolute inset-0"
            style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
          >
            <FarmScenarioScene
              day={baselineDay}
              isPaddy={baselineDay.isPaddy}
              cropName={baselineDay.cropName || cropName}
              cropProfile={baselineProfile}
              growthStage={growthStage}
              scenarioTitle={baselineTitle}
              scenarioTag={isTe ? "సందర్భం A · స్థిరం" : "Scenario A · Baseline"}
              accent="baseline"
              hudAlign="left"
              language={language}
            />
          </div>

          <div
            className="pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-white shadow-[0_0_10px_rgba(0,0,0,0.5)]"
            style={{ left: `${splitPct}%` }}
          >
            <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-forest-900/90 text-white shadow-xl">
              <MoveHorizontal className="h-4 w-4" />
            </div>
          </div>

          <input
            type="range"
            min={8}
            max={92}
            value={splitPct}
            onChange={(e) => setSplitPct(Number(e.target.value))}
            aria-label="Drag to compare Scenario A and Scenario B"
            className="sr-only"
          />
        </div>
      )}
    </div>
  );
}
