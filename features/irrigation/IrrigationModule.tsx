"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CloudRain,
  Droplets,
  Plus,
  Volume2,
  VolumeX,
} from "lucide-react";
import { SoilMoistureVessel } from "@/components/visual/CropVisuals";
import { DataNotice } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsyncData, useFarmContext, useVoice } from "@/hooks";
import { calculateIrrigationNeed } from "@/lib/agronomy/engine";
import { buildScenarioTimeline } from "@/lib/simulation/timeline";
import { formatArea, formatDateShort } from "@/lib/format";
import { getCopy, localizeCropName } from "@/lib/i18n";
import { referenceDataService } from "@/services";

export function IrrigationModule() {
  const { selectedFarm, preferences, language } = useFarmContext();
  const isTe = language === "te";
  const copy = getCopy(language);
  const voice = useVoice(language);

  const weatherState = useAsyncData(
    () =>
      referenceDataService.getWeatherSnapshot(
        selectedFarm ? `${selectedFarm.district}, ${selectedFarm.state}` : undefined,
        selectedFarm?.center
      ),
    [selectedFarm?.id, selectedFarm?.center.lat, selectedFarm?.center.lng]
  );

  const plansState = useAsyncData(
    () => referenceDataService.listIrrigationPlans(selectedFarm?.id),
    [selectedFarm?.id]
  );

  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().slice(0, 10));
  const [duration, setDuration] = useState("60");

  const weather = weatherState.data;
  const rain48h = weather
    ? weather.forecast7Day.slice(0, 2).reduce((sum, d) => sum + d.rainMm, 0)
    : 0;

  const waterBalance = useMemo(() => {
    if (!selectedFarm || !weather || weather.evapotranspirationMm <= 0) return null;
    return calculateIrrigationNeed({
      cropName: selectedFarm.primaryCrop,
      stage: selectedFarm.growthStage,
      areaAcres: selectedFarm.totalAreaAcres,
      et0MmPerDay: weather.evapotranspirationMm,
      forecastRainMmNext48h: rain48h,
      irrigationMethod: selectedFarm.primaryIrrigation,
    });
  }, [selectedFarm, weather, rain48h]);

  const timeline7 = useMemo(() => {
    if (!selectedFarm) return null;
    return buildScenarioTimeline({
      farm: selectedFarm,
      weather: weather ?? null,
      horizonDays: 6,
      delayDays: 0,
      waterReductionPct: 0,
      extraRainMm: 0,
      initialPaddyDepthMm: 35,
      initialSoilMoisturePct: selectedFarm.waterStatusPct ?? 58,
    });
  }, [selectedFarm, weather]);

  const nextIrrDay = useMemo(() => {
    if (!timeline7) return null;
    return timeline7.baseline.find((d) => d.isIrrigating) ?? null;
  }, [timeline7]);

  const waterPct = selectedFarm?.waterStatusPct ?? null;
  const skipForRain = waterBalance?.recommendation === "skip_rain";
  const needsWater = skipForRain
    ? false
    : waterBalance?.recommendation === "water_now" || (waterPct !== null && waterPct < 50);

  const actionHeadline = skipForRain
    ? isTe
      ? "ప్రస్తుతం నీరు అవసరం లేదు — వర్షం తర్వాత చూడండి"
      : "Hold irrigation — reassess after expected rainfall"
    : needsWater
    ? isTe
      ? "ఈరోజు లేదా రేపు నీరు పెట్టండి (నేల తనిఖీ తర్వాత)"
      : "Irrigation recommended today, subject to physical field check"
    : nextIrrDay
    ? isTe
      ? `తదుపరి తడి: ${nextIrrDay.dayLabel} (${nextIrrDay.date})`
      : `Next modeled watering window: ${nextIrrDay.dayLabel} (${nextIrrDay.date})`
    : isTe
    ? "రేపు పొలాన్ని పరిశీలించండి"
    : "Monitor field tomorrow — no urgent watering indicated";

  const summaryText = skipForRain
    ? isTe
      ? `రాబోయే 48 గంటల్లో ${rain48h.toFixed(1)} mm వర్షం సూచన ఉంది. నీరు పెట్టడం ఆపి మళ్లీ నేలను చూడండి.`
      : `Rain is forecast (${rain48h.toFixed(1)} mm in next 48h). Consider holding irrigation and re-checking soil.`
    : waterBalance
    ? isTe
      ? `FAO-56 లెక్క ప్రకారం రోజుకు సుమారు ${waterBalance.etcMmDay} mm నీరు అవసరం (Kc ${waterBalance.kc}, ET₀ ${weather?.evapotranspirationMm}). ${selectedFarm?.totalAreaAcres ? `సుమారు ${waterBalance.grossLitersPerDay.toLocaleString("en-IN")} లీ/రోజు.` : ""}`
      : `FAO-56 estimate: ~${waterBalance.etcMmDay} mm/day crop water need (Kc ${waterBalance.kc} × ET₀ ${weather?.evapotranspirationMm}). ${selectedFarm?.totalAreaAcres ? `~${waterBalance.grossLitersPerDay.toLocaleString("en-IN")} L/day via ${selectedFarm.primaryIrrigation}.` : ""}`
    : "Loading weather ET₀ balance. Always touch the soil physically before starting your pump.";

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarm) return;
    const mins = Math.max(15, Number(duration) || 60);
    const estLiters =
      waterBalance && waterBalance.grossLitersPerDay > 0
        ? Math.round((waterBalance.grossLitersPerDay * mins) / 90)
        : mins * 260;

    const next = await referenceDataService.createIrrigationPlan({
      farmId: selectedFarm.id,
      fieldName: isTe ? "మొత్తం పొలం" : "Whole Farm",
      cropName: selectedFarm.primaryCrop ?? "Crop",
      method: selectedFarm.primaryIrrigation,
      scheduledDate,
      durationMinutes: mins,
      estimatedLiters: estLiters,
      status: "Planned",
      reason: skipForRain ? "Review before watering — rain forecast" : "Farmer-scheduled watering",
    });
    plansState.setData(next.filter((i) => i.farmId === selectedFarm.id));
  }

  async function markDone(id: string) {
    const next = await referenceDataService.updateIrrigationStatus(id, "Completed");
    plansState.setData(next.filter((i) => !selectedFarm || i.farmId === selectedFarm.id));
  }

  const plans = plansState.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            {isTe ? "స్మార్ట్ నీటిపారుదల నిర్ణయాలు" : "Irrigation Decision Engine"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {selectedFarm
              ? `${selectedFarm.name} · ${formatArea(selectedFarm.totalAreaAcres, preferences.areaUnit)} · ${selectedFarm.primaryIrrigation} · ${timeline7?.isPaddy ? "Paddy Standing-Water" : "Upland Root-Zone"}`
              : copy.more.items.irrigation.desc}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={weather && !weather.isIllustrative ? "success" : "warning"}>
            {weather && !weather.isIllustrative ? "Open-Meteo Live ET₀" : copy.common.sampleData}
          </Badge>
          <Button variant="outline" size="sm" className="rounded-full" asChild>
            <Link href="/simulate">
              Visual What-If <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      <DataNotice tone="info">
        {isTe
          ? "FAO-56 నీటి లెక్క వాతావరణ ET₀ ఆధారంగా ఉంది. నేల తేమ శాతం నమూనా మాత్రమే — పంపు ఆన్ చేసే ముందు నేలను తాకి చూడండి."
          : "Answers 'When should I water again?' using crop-specific FAO-56 ET₀ × Kc and forecast rainfall. Soil moisture values are modeled assumptions until field sensors are installed."}
      </DataNotice>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
        <div
          className={`md:col-span-7 rounded-3xl border-2 p-6 flex flex-col sm:flex-row items-center gap-6 ${
            skipForRain
              ? "border-sky-300 bg-sky-50/80"
              : needsWater
              ? "border-amber-300 bg-amber-50/75"
              : "border-forest-200 bg-forest-50/60"
          }`}
        >
          {waterPct !== null && (
            <SoilMoistureVessel
              percent={waterPct}
              label={isTe ? "తేమ (నమూనా)" : "Est. starting"}
            />
          )}
          <div className="space-y-3 text-center sm:text-left flex-1">
            <Badge variant={skipForRain ? "info" : needsWater ? "warning" : "success"}>
              {skipForRain ? (
                <><CloudRain className="h-3 w-3" /> {isTe ? "వర్షం సూచన — ఆపండి" : "Hold for rain"}</>
              ) : needsWater ? (
                isTe ? "నీరు పరిశీలించండి" : "Check watering"
              ) : (
                isTe ? "స్థిరంగా ఉంది" : "On track"
              )}
            </Badge>
            <h2 className="text-lg sm:text-xl font-bold text-foreground leading-snug">
              {actionHeadline}
            </h2>
            <p className="text-sm text-foreground/85 leading-relaxed">{summaryText}</p>
            {waterBalance && (
              <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
                <div className="rounded-xl bg-card/85 border border-border/70 p-2">
                  <div className="text-muted-foreground">ETc</div>
                  <div className="font-bold tabular-nums">{waterBalance.etcMmDay} mm</div>
                </div>
                <div className="rounded-xl bg-card/85 border border-border/70 p-2">
                  <div className="text-muted-foreground">Rain 48h</div>
                  <div className="font-bold tabular-nums">{rain48h.toFixed(1)} mm</div>
                </div>
                <div className="rounded-xl bg-card/85 border border-border/70 p-2">
                  <div className="text-muted-foreground">Net Need</div>
                  <div className="font-bold tabular-nums">{waterBalance.netIrrigationMmDay} mm</div>
                </div>
              </div>
            )}
            <Button
              variant="outline"
              size="sm"
              className="rounded-full bg-card font-semibold"
              onClick={() => voice.speak(`${actionHeadline}. ${summaryText}`, "irr_sum")}
            >
              {voice.speakingId === "irr_sum" && voice.isSpeaking ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
              {copy.common.listen}
            </Button>
          </div>
        </div>

        <form onSubmit={handleAdd} className="md:col-span-5 rounded-3xl border border-border bg-card p-6 space-y-4 shadow-sm">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Droplets className="h-5 w-5 text-sky-700" />
            {isTe ? "నీటి ప్రణాళిక జోడించండి" : "Schedule a Watering"}
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold">{isTe ? "తేదీ" : "Date"}</span>
              <Input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <span className="text-xs font-semibold">{isTe ? "నిమిషాలు" : "Minutes"}</span>
              <Input type="number" min="15" step="15" value={duration} onChange={(e) => setDuration(e.target.value)} />
            </div>
          </div>
          <Button type="submit" size="lg" className="w-full rounded-full font-bold">
            <Plus className="h-5 w-5" />
            {isTe ? "షెడ్యూల్‌లో జోడించండి" : "Add Watering"}
          </Button>
        </form>
      </div>

      {/* Visual 7-Day Irrigation Calendar */}
      {timeline7 && (
        <div className="rounded-3xl border border-border bg-card p-5 sm:p-6 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-forest-700" />
              {isTe ? "7 రోజుల నీటిపారుదల క్యాలెండర్" : "7-Day Visual Irrigation Calendar"}
            </h2>
            <span className="text-[11px] text-muted-foreground">
              {timeline7.isPaddy
                ? `Standing water balance (perc ${timeline7.percolationRateMmDay} + seep ${timeline7.seepageRateMmDay} mm/d)`
                : `Root-zone balance (${timeline7.availableWaterCapacityMm} mm est. capacity)`}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {timeline7.baseline.map((d) => (
              <div
                key={d.date + d.dayIndex}
                className={`rounded-2xl border p-3 text-center space-y-1.5 ${
                  d.isIrrigating
                    ? "border-sky-400 bg-sky-50"
                    : d.rainMm >= 5
                    ? "border-slate-300 bg-slate-50"
                    : d.stressState === "water_stress"
                    ? "border-amber-300 bg-amber-50"
                    : "border-border bg-background"
                }`}
              >
                <div className="text-[11px] font-bold text-foreground">{d.dayLabel}</div>
                <div className="text-[10px] text-muted-foreground">{d.date.slice(5)}</div>
                <div className="flex items-center justify-center gap-1 min-h-[20px]">
                  {d.isIrrigating && <Droplets className="h-4 w-4 text-sky-600" />}
                  {d.rainMm >= 2 && <CloudRain className="h-4 w-4 text-slate-600" />}
                  {!d.isIrrigating && d.rainMm < 2 && <span className="text-[10px] font-semibold text-emerald-700">Monitor</span>}
                </div>
                <div className="text-xs font-bold tabular-nums text-foreground">
                  {timeline7.isPaddy ? `${Math.round(d.standingWaterMm)} mm` : `~${d.rootZonePct}%`}
                </div>
                <div className="text-[10px] text-muted-foreground tabular-nums">
                  ETc {d.etcMm} · Rain {d.rainMm}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-3xl border border-border bg-card p-5 sm:p-6 space-y-3 shadow-sm">
        <h2 className="text-lg font-bold">{isTe ? "నమోదైన నీటి షెడ్యూల్" : "Scheduled Watering Log"}</h2>
        {plans.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {isTe ? "ఇంకా ప్లాన్ లేదు." : "No watering planned yet."}
          </p>
        ) : (
          plans.map((item) => (
            <div key={item.id} className="rounded-2xl border border-border p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-bold text-sm">
                  {formatDateShort(item.scheduledDate)} · {item.durationMinutes}{" "}
                  {isTe ? "నిమి" : "min"} ({item.method}) · ~{item.estimatedLiters.toLocaleString("en-IN")} L
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{item.reason}</p>
              </div>
              {item.status === "Planned" ? (
                <Button size="sm" variant="secondary" className="rounded-full font-semibold" onClick={() => void markDone(item.id)}>
                  <Check className="h-4 w-4" />
                  {isTe ? "పూర్తయింది" : "Mark Done"}
                </Button>
              ) : (
                <Badge variant="success">{isTe ? "పూర్తయింది" : "Done"}</Badge>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
