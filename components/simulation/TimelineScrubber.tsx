"use client";

import React from "react";
import { CloudRain, Droplets, Pause, Play } from "lucide-react";
import { DailyWaterState } from "@/lib/simulation/timeline";

interface TimelineScrubberProps {
  baseline: DailyWaterState[];
  alternative: DailyWaterState[];
  activeDayIndex: number;
  onSelectDay: (idx: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  language: "en" | "te";
}

export function TimelineScrubber({
  baseline,
  alternative,
  activeDayIndex,
  onSelectDay,
  isPlaying,
  onTogglePlay,
  language,
}: TimelineScrubberProps) {
  const isTe = language === "te";
  const maxIdx = Math.max(0, baseline.length - 1);

  return (
    <div className="rounded-2xl border border-emerald-950/10 bg-white/85 backdrop-blur-sm p-4 space-y-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-forest-800 hover:bg-forest-700 text-white shadow-sm transition"
            aria-label={isPlaying ? "Pause timeline" : "Play timeline"}
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
          </button>
          <div>
            <div className="text-xs font-bold text-forest-950">
              {isTe ? "కాలక్రమ ప్రయాణం" : "Simulated Timeline"}
            </div>
            <div className="text-[11px] text-forest-900/65">
              {baseline[activeDayIndex]?.dayLabel} · {baseline[activeDayIndex]?.date}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 text-[10.5px] font-semibold text-forest-900/75">
          <span className="inline-flex items-center gap-1">
            <Droplets className="h-3 w-3 text-sky-600" />
            {isTe ? "తడి రోజు" : "Irrigation"}
          </span>
          <span className="inline-flex items-center gap-1">
            <CloudRain className="h-3 w-3 text-slate-600" />
            {isTe ? "వర్షం" : "Rain"}
          </span>
        </div>
      </div>

      {/* Smooth range slider */}
      <input
        type="range"
        min={0}
        max={maxIdx}
        step={1}
        value={activeDayIndex}
        onChange={(e) => onSelectDay(Number(e.target.value))}
        aria-label="Select simulated day"
        className="w-full accent-emerald-700 cursor-pointer"
      />

      {/* Interactive day chips */}
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
        {baseline.map((bDay, idx) => {
          const aDay = alternative[idx];
          const selected = idx === activeDayIndex;
          const hasRain = bDay.rainMm >= 2 || (aDay?.rainMm ?? 0) >= 2;
          const hasIrr = bDay.isIrrigating || aDay?.isIrrigating;
          return (
            <button
              key={bDay.date + idx}
              type="button"
              onClick={() => onSelectDay(idx)}
              className={`rounded-xl border px-1.5 py-2 text-center transition-all ${
                selected
                  ? "border-forest-700 bg-forest-800 text-white shadow-sm"
                  : "border-emerald-950/10 bg-white/75 text-forest-900 hover:bg-emerald-50"
              }`}
            >
              <div className="text-[10.5px] font-bold leading-tight truncate">
                {idx === 0 ? (isTe ? "ఈరోజు" : "Today") : idx === 1 ? (isTe ? "రేపు" : "Day 1") : `Day ${idx}`}
              </div>
              <div className="mt-1 flex items-center justify-center gap-1 min-h-[14px]">
                {hasIrr && (
                  <Droplets
                    className={`h-3 w-3 ${selected ? "text-sky-300" : "text-sky-600"}`}
                  />
                )}
                {hasRain && (
                  <CloudRain
                    className={`h-3 w-3 ${selected ? "text-emerald-200" : "text-slate-500"}`}
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
