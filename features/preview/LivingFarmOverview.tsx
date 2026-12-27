"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bot,
  Calendar,
  CheckCircle2,
  ClipboardList,
  CloudRain,
  CloudSun,
  Droplets,
  FlaskConical,
  Info,
  Leaf,
  MapPin,
  Plus,
  ScanLine,
  SlidersHorizontal,
  Sprout,
  TrendingUp,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import { AddMyFarmModal } from "@/components/farms/AddMyFarmModal";
import { Badge } from "@/components/ui/badge";
import { useAsyncData, useFarmContext, useVoice } from "@/hooks";
import { calculateIrrigationNeed, getCropLifecycle, interpretSoilTest } from "@/lib/agronomy/engine";
import { generateEarlyWarnings } from "@/lib/agronomy/earlyWarning";
import { formatArea } from "@/lib/format";
import { getCopy, getLocalizedGreeting, localizeCropName } from "@/lib/i18n";
import { referenceDataService, soilService } from "@/services";

const FarmBoundaryMap = dynamic(
  () => import("@/components/spatial/FarmBoundaryMap").then((m) => m.FarmBoundaryMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-[260px] sm:h-[290px] w-full rounded-2xl bg-emerald-950/30 animate-pulse" />
    ),
  }
);

export function LivingFarmOverview() {
  const {
    selectedFarm,
    preferences,
    language,
    hydrated,
    updateFarmBoundary,
  } = useFarmContext();

  const isTe = language === "te";
  const copy = getCopy(language);
  const voice = useVoice(language);
  const [addOpen, setAddOpen] = useState(false);

  const weatherState = useAsyncData(
    () =>
      selectedFarm
        ? referenceDataService.getWeatherSnapshot(
            `${selectedFarm.district}, ${selectedFarm.state}`,
            selectedFarm.center
          )
        : Promise.resolve(null),
    [selectedFarm?.id, selectedFarm?.center.lat, selectedFarm?.center.lng]
  );

  const soilState = useAsyncData(
    () => (selectedFarm ? soilService.listSoilTests(selectedFarm.id) : Promise.resolve([])),
    [selectedFarm?.id]
  );

  const yieldState = useAsyncData(() => referenceDataService.getYieldTrends(), []);

  const weather = weatherState.data;
  const latestSoil = soilState.data?.[0] ?? null;
  const soilSummary = useMemo(
    () => interpretSoilTest(latestSoil, selectedFarm?.primaryCrop),
    [latestSoil, selectedFarm?.primaryCrop]
  );

  const cropName = localizeCropName(selectedFarm?.primaryCrop, language);
  const lifecycle = useMemo(
    () => getCropLifecycle(selectedFarm?.primaryCrop),
    [selectedFarm?.primaryCrop]
  );

  const rain48h = weather
    ? weather.forecast7Day.slice(0, 2).reduce((sum, d) => sum + d.rainMm, 0)
    : 0;
  const todayForecast = weather?.forecast7Day?.[0] ?? null;

  const waterBalance = useMemo(() => {
    if (!selectedFarm || !weather || weather.evapotranspirationMm <= 0) return null;
    return calculateIrrigationNeed({
      cropName: selectedFarm.primaryCrop,
      stage: selectedFarm.growthStage,
      areaAcres: Math.max(selectedFarm.totalAreaAcres, 1),
      et0MmPerDay: weather.evapotranspirationMm,
      forecastRainMmNext48h: rain48h,
      irrigationMethod: selectedFarm.primaryIrrigation,
    });
  }, [selectedFarm, weather, rain48h]);

  const earlyWarnings = useMemo(() => {
    if (!selectedFarm || !weather) return [];
    return generateEarlyWarnings({
      weather,
      cropName: selectedFarm.primaryCrop,
      growthStage: selectedFarm.growthStage,
      areaAcres: Math.max(selectedFarm.totalAreaAcres, 1),
      irrigationMethod: selectedFarm.primaryIrrigation,
    });
  }, [selectedFarm, weather]);

  // Days elapsed & real growth progress strictly from recorded sowingDate (never fabricated)
  const cropTiming = useMemo(() => {
    if (!selectedFarm?.sowingDate) return null;
    const sown = new Date(selectedFarm.sowingDate);
    if (Number.isNaN(sown.getTime())) return null;
    const totalDays = lifecycle.stages.reduce((s, st) => s + st.daysTypical, 0);
    const daysElapsed = Math.max(0, Math.floor((Date.now() - sown.getTime()) / 86_400_000));
    const progressPct = Math.min(100, Math.round((daysElapsed / Math.max(totalDays, 1)) * 100));
    return { daysElapsed, totalDays, progressPct };
  }, [selectedFarm?.sowingDate, lifecycle]);

  const currentStageIdx = useMemo(() => {
    if (!selectedFarm?.growthStage) return -1;
    return lifecycle.stages.findIndex((s) => s.stage === selectedFarm.growthStage);
  }, [lifecycle, selectedFarm?.growthStage]);

  // Real evidence-backed Daily Briefing items
  const briefingItems = useMemo(() => {
    const items: { tone: "good" | "warn" | "info"; text: string }[] = [];

    if (selectedFarm) {
      if (selectedFarm.cropCondition === "Healthy") {
        items.push({
          tone: "good",
          text: isTe ? `${cropName} ఆరోగ్యంగా పెరుగుతోంది.` : `${selectedFarm.primaryCrop ?? "Crop"} is recorded as Healthy.`,
        });
      } else if (selectedFarm.cropCondition === "Watch" || selectedFarm.cropCondition === "Stress") {
        items.push({
          tone: "warn",
          text: isTe
            ? `${cropName} లో జాగ్రత్త అవసరం (${selectedFarm.growthStage ? copy.stages[selectedFarm.growthStage] : ""}).`
            : `${selectedFarm.primaryCrop ?? "Crop"} needs attention during ${selectedFarm.growthStage ?? "growth"}.`,
        });
      }
    }

    if (waterBalance) {
      items.push({
        tone: waterBalance.recommendation === "water_now" ? "warn" : "good",
        text:
          waterBalance.recommendation === "skip_rain"
            ? isTe
              ? "వర్ష సూచన ఉంది — తడులను వాయిదా వేయండి."
              : "Rain covers near-term ETc — consider delaying irrigation."
            : waterBalance.recommendation === "water_now"
            ? isTe
              ? `నీటి అవసరం ఎక్కువగా ఉంది (~${waterBalance.netIrrigationMmDay} mm/రోజు).`
              : `Elevated water need (~${waterBalance.netIrrigationMmDay} mm/day net).`
            : isTe
            ? `నీటి అవసరం స్థిరంగా ఉంది (~${waterBalance.etcMmDay} mm/రోజు ETc).`
            : `Daily crop water need ~${waterBalance.etcMmDay} mm ETc.`,
      });
    }

    for (const w of earlyWarnings) {
      if (waterBalance && w.category === "water_stress") continue;
      items.push({
        tone: w.severity === "high" ? "warn" : "info",
        text: isTe ? w.titleTe : w.titleEn,
      });
      if (items.length >= 4) break;
    }

    if (!latestSoil) {
      items.push({
        tone: "info",
        text: isTe
          ? "మట్టి పరీక్ష వివరాలు ఇంకా నమోదు కాలేదు — ల్యాబ్ పరీక్ష చేయండి."
          : "No soil test linked yet — record a Soil Health Card.",
      });
    }

    if (items.length === 0) {
      items.push({
        tone: "info",
        text: isTe
          ? "ప్రస్తుత వివరాల ప్రకారం పొలం పరిస్థితి స్థిరంగా ఉంది."
          : "No urgent alerts detected from available farm and weather records.",
      });
    }
    return items.slice(0, 4);
  }, [selectedFarm, waterBalance, earlyWarnings, latestSoil, isTe, cropName, copy.stages]);

  const yieldTrendData = useMemo(() => {
    const trends = yieldState.data ?? [];
    const cropKey = (selectedFarm?.primaryCrop ?? "").toLowerCase();
    return trends.map((pt) => {
      const value = cropKey.includes("wheat")
        ? pt.wheat
        : cropKey.includes("rice") || cropKey.includes("paddy")
        ? pt.rice
        : cropKey.includes("soy")
        ? pt.soybean
        : pt.cotton;
      return { season: pt.season, yieldQ: value };
    });
  }, [yieldState.data, selectedFarm?.primaryCrop]);

  const latestYield = yieldTrendData[yieldTrendData.length - 1]?.yieldQ ?? null;
  const firstYield = yieldTrendData[0]?.yieldQ ?? null;
  const yieldDeltaPct =
    latestYield !== null && firstYield !== null && firstYield > 0
      ? Math.round(((latestYield - firstYield) / firstYield) * 100)
      : null;

  const conditionBadge =
    selectedFarm?.cropCondition === "Healthy"
      ? { label: isTe ? "ఆరోగ్యంగా ఉంది" : "Healthy", cls: "bg-emerald-500 text-white" }
      : selectedFarm?.cropCondition === "Stress"
      ? { label: isTe ? "వెంటనే చూడండి" : "Needs Care", cls: "bg-rose-500 text-white" }
      : { label: isTe ? "జాగ్రత్త అవసరం" : "Watch", cls: "bg-amber-500 text-white" };

  const briefingSpeakText = briefingItems.map((b) => b.text).join(" ");

  return (
    <div className="space-y-5">
      {/* Greeting header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight text-forest-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.85)]">
            {getLocalizedGreeting(language)},{" "}
            <span className="text-emerald-700">{isTe ? "రైతు మిత్రమా" : "Farmer"}</span>
          </h1>
          <p className="text-sm text-forest-900/80 font-medium mt-0.5">
            {isTe
              ? "ఈరోజు మీ పొలం కోసం ప్రత్యక్ష వాతావరణం మరియు పంట సలహాలు."
              : "Live farm conditions, satellite boundary, and evidence-backed insights for today."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-forest-900 hover:bg-forest-800 text-white px-4 py-2 text-xs sm:text-sm font-bold shadow-md transition-all"
          >
            <Plus className="h-4 w-4 text-lime-300" />
            {isTe ? "నా పొలం జోడించు" : "Add My Farm"}
          </button>
        </div>
      </div>

      {/* HERO ROW: Satellite Farm Map Banner + Live Weather Glass Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 relative rounded-3xl overflow-hidden border border-white/60 shadow-xl min-h-[260px] sm:min-h-[280px] bg-emerald-950">
          {hydrated && selectedFarm ? (
            <>
              {/* Clean sunlit aerial farm backdrop (no fake boundary polygon drawn on stock imagery) */}
              <img
                src="/images/hero-farm.jpg"
                alt="Aerial sunlit farmland"
                className="absolute inset-0 h-full w-full object-cover object-center"
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "linear-gradient(95deg, rgba(4,34,22,0.86) 0%, rgba(4,34,22,0.52) 48%, rgba(4,34,22,0.16) 100%)",
                }}
              />
              <div className="relative z-10 flex h-full flex-col justify-between p-5 sm:p-7 max-w-lg">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-black/35 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-emerald-100 border border-white/20">
                    <MapPin className="h-3.5 w-3.5 text-lime-300" />
                    {selectedFarm.district}, {selectedFarm.state} · {selectedFarm.center.lat.toFixed(4)}°N, {selectedFarm.center.lng.toFixed(4)}°E
                  </div>
                  <h2 className="text-2xl sm:text-[30px] font-bold text-white leading-tight drop-shadow">
                    {selectedFarm.name}
                  </h2>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm font-medium text-emerald-50/95">
                    <span>{formatArea(selectedFarm.totalAreaAcres, preferences.areaUnit)}</span>
                    <span className="opacity-50">•</span>
                    <span>
                      {cropName}
                      {selectedFarm.season ? ` (${selectedFarm.season})` : ""}
                    </span>
                    {cropTiming && (
                      <>
                        <span className="opacity-50">•</span>
                        <span>{cropTiming.daysElapsed} {isTe ? "రోజులు" : "Days"}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="pt-4 flex flex-wrap items-center gap-2.5">
                  <Link
                    href="/preview/farms"
                    className="inline-flex items-center gap-2 rounded-full bg-lime-300 hover:bg-lime-200 text-forest-950 px-5 py-2.5 text-xs sm:text-sm font-bold shadow-lg transition-all"
                  >
                    {isTe ? "లైవ్ పొలం మ్యాప్ చూడండి" : "Open Interactive Farm Map"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a
                    href="#live-boundary-map"
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white px-4 py-2.5 text-xs font-semibold transition-colors"
                  >
                    {isTe ? "సరిహద్దు చూడండి" : "Jump to Map"}
                  </a>
                </div>
              </div>
            </>
          ) : (
            <div className="relative h-full min-h-[265px] flex flex-col justify-center p-6 sm:p-8 text-white">
              <img
                src="/images/hero-farm.jpg"
                alt="Farmland aerial view"
                className="absolute inset-0 h-full w-full object-cover opacity-55"
              />
              <div className="relative z-10 max-w-md space-y-3">
                <h2 className="text-2xl font-bold">{isTe ? "మీ అసలు పొలం సరిహద్దును జోడించండి" : "Add Your Real Farm Boundary"}</h2>
                <p className="text-sm text-emerald-50/90">
                  {isTe
                    ? "మేము ఊహించి మ్యాప్ చూపము. మీ పొలం స్థానాన్ని జోడిస్తే ప్రత్యక్ష వాతావరణం మరియు సలహాలు ఇక్కడ కనిపిస్తాయి."
                    : "We never invent farm locations. Register your farm to unlock live weather, irrigation, and crop health insights."}
                </p>
                <button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  className="inline-flex items-center gap-2 rounded-full bg-lime-300 text-forest-950 px-5 py-2.5 text-sm font-bold shadow-md"
                >
                  <Plus className="h-4 w-4" />
                  {isTe ? "నా పొలం జోడించు" : "Add My Farm"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Live Weather Glass Card */}
        <Link
          href="/preview/weather"
          className="lg:col-span-4 lf-glass-dark rounded-3xl p-5 sm:p-6 flex flex-col justify-between text-white group transition-transform hover:-translate-y-0.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-md border border-white/20">
                {todayForecast && todayForecast.rainProbPct >= 50 ? (
                  <CloudRain className="h-8 w-8 text-sky-300" />
                ) : (
                  <CloudSun className="h-8 w-8 text-amber-300" />
                )}
              </div>
              <div>
                <div className="text-3xl sm:text-4xl font-bold tabular-nums leading-none">
                  {weather ? `${Math.round(weather.currentTempC)}°C` : "--°C"}
                </div>
                <div className="text-xs sm:text-sm text-emerald-100/90 mt-1">
                  {weather?.condition ?? (isTe ? "లోడ్ అవుతోంది..." : "Loading weather...")}
                </div>
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] font-medium text-emerald-100/80">
                {isTe ? "వర్ష సూచన" : "Rain (24h)"}
              </div>
              <div className="mt-1 inline-flex items-center gap-1 text-lg sm:text-xl font-bold text-sky-300 tabular-nums">
                <Droplets className="h-4 w-4" />
                {todayForecast ? `${Math.round(todayForecast.rainProbPct)}%` : "--"}
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-white/15 flex items-center justify-between text-xs text-emerald-100/90">
            <div className="flex items-center gap-3 tabular-nums font-semibold">
              <span className="inline-flex items-center gap-1">
                <ArrowUp className="h-3.5 w-3.5 text-amber-300" />
                {todayForecast ? `${Math.round(todayForecast.tempMaxC)}°C` : "--"}
              </span>
              <span className="inline-flex items-center gap-1">
                <ArrowDown className="h-3.5 w-3.5 text-sky-300" />
                {todayForecast ? `${Math.round(todayForecast.tempMinC)}°C` : "--"}
              </span>
            </div>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-lime-200">
              {weather?.isIllustrative ? "Fallback" : "Open-Meteo Live"}
            </span>
          </div>
        </Link>
      </div>

      {/* MIDDLE ROW: Crop Health & Growth Progress + Daily Farm Briefing */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 lf-glass-card rounded-3xl overflow-hidden grid grid-cols-1 sm:grid-cols-12">
          <div className="sm:col-span-4 relative min-h-[160px]">
            <img
              src="/images/preview/crop-health-closeup.jpg"
              alt="Healthy sunlit crop closeup"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="sm:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <Leaf className="h-4 w-4 text-emerald-600" />
                  {isTe ? "పంట ఆరోగ్యం" : "Crop Health"}
                </div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-2xl sm:text-3xl font-bold text-forest-950">
                    {conditionBadge.label}
                  </span>
                  <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${conditionBadge.cls}`}>
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-forest-900/75 font-medium">
                  <strong className="text-emerald-800">{cropName}</strong>
                  {cropTiming ? ` • ${cropTiming.daysElapsed} ${isTe ? "రోజులు" : "Days"}` : ""}
                  {selectedFarm?.growthStage ? ` (${copy.stages[selectedFarm.growthStage]})` : ""}
                </p>
              </div>

              {selectedFarm?.growthStage && (
                <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200/80 px-3 py-2 text-center">
                  <div className="text-[10px] font-semibold text-emerald-800/80 uppercase tracking-wide">
                    {isTe ? "ప్రస్తుత దశ" : "Current Stage"}
                  </div>
                  <div className="text-xs font-bold text-emerald-900 mt-0.5">
                    {copy.stages[selectedFarm.growthStage]}
                  </div>
                </div>
              )}
            </div>

            {/* Growth bar (strictly computed from recorded sowing date) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-forest-900/80">
                <span>{isTe ? "పెరుగుదల ప్రగతి" : "Growth Progress"}</span>
                <span className="tabular-nums font-bold text-forest-950">
                  {cropTiming ? `${cropTiming.progressPct}%` : isTe ? "విత్తిన తేదీ నమోదు చేయండి" : "Add sowing date"}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-emerald-950/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-600 via-green-500 to-lime-400 transition-all"
                  style={{ width: `${cropTiming ? cropTiming.progressPct : 0}%` }}
                />
              </div>
              <div className="grid grid-cols-7 gap-1 pt-1">
                {lifecycle.stages.map((st, idx) => {
                  const done = currentStageIdx !== -1 && idx <= currentStageIdx;
                  return (
                    <div key={st.stage} className="text-center">
                      <div
                        className={`mx-auto h-1.5 rounded-full ${
                          done ? "bg-emerald-600" : "bg-emerald-950/12"
                        }`}
                      />
                      <span className="mt-1 block text-[9.5px] font-medium text-forest-900/75 leading-tight break-words">
                        {isTe ? st.labelTe : st.labelEn}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Daily Farm Briefing Glass Card */}
        <div className="lg:col-span-4 lf-glass-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-forest-950 flex items-center gap-2">
                <ClipboardList className="h-5 w-5 text-emerald-700" />
                {isTe ? "ఈరోజు పొలం సమాచారం" : "Daily Farm Briefing"}
              </h2>
              <button
                type="button"
                onClick={() => voice.speak(briefingSpeakText, "lf_brief")}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 px-2.5 py-1 text-[11px] font-bold text-emerald-900"
              >
                {voice.speakingId === "lf_brief" && voice.isSpeaking ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                {copy.common.listen}
              </button>
            </div>

            <ul className="space-y-2.5">
              {briefingItems.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-[13px] font-medium text-forest-900">
                  {item.tone === "good" ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : item.tone === "warn" ? (
                    <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                  ) : (
                    <Info className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
                  )}
                  <span className="leading-snug">{item.text}</span>
                </li>
              ))}
            </ul>
          </div>

          <Link
            href="/preview/assistant"
            className="inline-flex items-center justify-between rounded-2xl bg-emerald-50/90 hover:bg-emerald-100 border border-emerald-200/80 px-3.5 py-2 text-xs font-bold text-emerald-900 transition-colors"
          >
            <span>{isTe ? "AI సహాయకుడిని అడగండి" : "Ask AI Assistant about today"}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* INSIGHTS ROW: Soil Intelligence + Irrigation + Yield Forecast */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
        {/* Soil Intelligence */}
        <div className="lg:col-span-4 lf-glass-card rounded-3xl overflow-hidden grid grid-cols-12">
          <div className="col-span-4 relative min-h-[168px]">
            <img
              src="/images/preview/soil-roots-closeup.jpg"
              alt="Plant roots in fertile soil"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="col-span-8 p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-sm font-bold text-forest-950">
                <FlaskConical className="h-4 w-4 text-emerald-700" />
                {isTe ? "మట్టి ఆరోగ్యం" : "Soil Intelligence"}
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-forest-900/75">pH Level</span>
                  <span className="font-bold text-forest-950 tabular-nums">
                    {latestSoil?.ph != null ? latestSoil.ph.toFixed(1) : "—"}
                    {latestSoil?.ph != null && (
                      <Badge variant="secondary" className="ml-1.5 text-[10px] py-0 px-1.5">
                        {soilSummary.phStatus}
                      </Badge>
                    )}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-forest-900/75">Organic C</span>
                  <span className="font-bold text-forest-950 tabular-nums">
                    {latestSoil?.organicCarbonPct != null ? `${latestSoil.organicCarbonPct}%` : "—"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-forest-900/75">Nitrogen</span>
                  <span className="font-bold text-forest-950">
                    {latestSoil?.nitrogenKgHa != null ? `${latestSoil.nitrogenKgHa} kg/ha` : isTe ? "పరీక్ష లేదు" : "Not tested"}
                  </span>
                </div>
              </div>
            </div>
            <Link
              href="/preview/soil"
              className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 hover:text-emerald-950"
            >
              {isTe ? "మట్టి నివేదిక చూడండి" : "View Soil Report"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Irrigation */}
        <div className="lg:col-span-4 lf-glass-card rounded-3xl overflow-hidden grid grid-cols-12">
          <div className="col-span-4 relative min-h-[168px]">
            <img
              src="/images/preview/irrigation-water.jpg"
              alt="Clean irrigation water flowing into crop rows"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="col-span-8 p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-sm font-bold text-forest-950">
                <Droplets className="h-4 w-4 text-sky-600" />
                {isTe ? "నీటిపారుదల" : "Irrigation"}
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-forest-900/75 inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" /> {isTe ? "పద్ధతి" : "Method"}
                  </span>
                  <strong className="text-forest-950">{selectedFarm?.primaryIrrigation ?? "—"}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-forest-900/75">{isTe ? "రోజువారీ నీరు" : "Est. Water"}</span>
                  <strong className="text-forest-950 tabular-nums">
                    {waterBalance
                      ? waterBalance.grossLitersPerDay > 0
                        ? `${waterBalance.grossLitersPerDay.toLocaleString()} L`
                        : `${waterBalance.etcMmDay} mm ETc`
                      : "—"}
                  </strong>
                </div>
              </div>
            </div>
            <Link
              href="/preview/irrigation"
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-100 hover:bg-emerald-200 border border-emerald-300/70 px-3 py-1.5 text-xs font-bold text-emerald-950 transition-colors"
            >
              {isTe ? "తడుల ప్రణాళిక" : "Plan Irrigation"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Yield Forecast Glass Chart */}
        <div className="md:col-span-2 lg:col-span-4 lf-glass-card rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-sm font-bold text-forest-950">
                <TrendingUp className="h-4 w-4 text-emerald-700" />
                {isTe ? "దిగుబడి సూచిక (నమూనా)" : "Yield Trend (Reference)"}
              </div>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-xl sm:text-2xl font-bold text-forest-950 tabular-nums">
                  {latestYield !== null ? `~${latestYield} q/acre` : "—"}
                </span>
                {yieldDeltaPct !== null && (
                  <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold tabular-nums">
                    {yieldDeltaPct >= 0 ? `+${yieldDeltaPct}%` : `${yieldDeltaPct}%`}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="h-[88px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={yieldTrendData} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="lfYieldGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16a34a" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#16a34a" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="season" tick={{ fontSize: 10, fill: "#14532d" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid rgba(255,255,255,0.8)",
                    background: "rgba(255,255,255,0.92)",
                    fontSize: 11,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="yieldQ"
                  stroke="#15803d"
                  strokeWidth={2.5}
                  fill="url(#lfYieldGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="text-forest-900/60">
              {isTe ? "సూచనాత్మక చరిత్ర మాత్రమే" : "Illustrative benchmark series"}
            </span>
            <Link
              href="/preview/yield-forecast"
              className="font-bold text-emerald-800 hover:text-emerald-950 inline-flex items-center gap-1"
            >
              {isTe ? "వివరాలు" : "View Details"}
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>

      {/* BOTTOM ROW: Explore Crop Simulator Banner + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 relative rounded-3xl overflow-hidden border border-white/40 shadow-xl min-h-[155px] flex items-center">
          <img
            src="/images/preview/simulator-sunset.jpg"
            alt="Golden sunrise over lush emerald farmland"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, rgba(4,34,22,0.86) 0%, rgba(4,34,22,0.52) 56%, rgba(4,34,22,0.12) 100%)",
            }}
          />
          <div className="relative z-10 p-6 sm:p-7 max-w-md space-y-3 text-white">
            <div className="inline-flex items-center gap-2 text-lg sm:text-2xl font-bold">
              <SlidersHorizontal className="h-5 w-5 text-lime-300" />
              {isTe ? "పంట సిమ్యులేటర్ ప్రయత్నించండి" : "Explore Crop Simulator"}
            </div>
            <p className="text-xs sm:text-sm text-emerald-50/90 leading-relaxed">
              {isTe
                ? "నీరు, పంట మార్పు, ఎరువులు మరియు వాతావరణ మార్పుల ప్రభావాన్ని ముందుగానే అంచనా వేయండి."
                : "Test irrigation, crop switches, weather risks, and profit scenarios before making field decisions."}
            </p>
            <Link
              href="/preview/simulate"
              className="inline-flex items-center gap-2 rounded-full bg-lime-300 hover:bg-lime-200 text-forest-950 px-5 py-2 text-xs sm:text-sm font-bold shadow-md transition-all"
            >
              {isTe ? "ఇప్పుడే సిమ్యులేట్ చేయండి" : "Simulate Now"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Quick Actions Glass Card */}
        <div className="lg:col-span-5 lf-glass-card rounded-3xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-forest-950 flex items-center gap-1.5">
            <Zap className="h-4 w-4 text-emerald-600" />
            {isTe ? "త్వరిత చర్యలు" : "Quick Actions"}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-2.5">
            <Link
              href="/preview/crop-health"
              className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-white/75 hover:bg-white border border-emerald-900/10 p-3 text-center shadow-xs transition-all hover:-translate-y-0.5"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                <ScanLine className="h-5 w-5" />
              </span>
              <span className="text-[11px] font-bold text-forest-950 leading-tight">
                {isTe ? "ఆకు ఫోటో పరీక్ష" : "Scan Crop Health"}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-white/75 hover:bg-white border border-emerald-900/10 p-3 text-center shadow-xs transition-all hover:-translate-y-0.5"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-100 text-emerald-900">
                <Sprout className="h-5 w-5" />
              </span>
              <span className="text-[11px] font-bold text-forest-950 leading-tight">
                {isTe ? "పొలం జోడించు" : "Add My Farm"}
              </span>
            </button>

            <Link
              href="/preview/simulate"
              className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-white/75 hover:bg-white border border-emerald-900/10 p-3 text-center shadow-xs transition-all hover:-translate-y-0.5"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                <SlidersHorizontal className="h-5 w-5" />
              </span>
              <span className="text-[11px] font-bold text-forest-950 leading-tight">
                {isTe ? "సిమ్యులేట్ చేయండి" : "Simulate Scenarios"}
              </span>
            </Link>

            <Link
              href="/preview/assistant"
              className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-white/75 hover:bg-white border border-emerald-900/10 p-3 text-center shadow-xs transition-all hover:-translate-y-0.5"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-800">
                <Bot className="h-5 w-5" />
              </span>
              <span className="text-[11px] font-bold text-forest-950 leading-tight">
                {isTe ? "AI సహాయకుడు" : "Ask AI Assistant"}
              </span>
            </Link>
          </div>
        </div>
      </div>

      {/* Dedicated Real Interactive Satellite Farm Boundary Map (zero overlapping scrim!) */}
      {hydrated && selectedFarm && (
        <section id="live-boundary-map" className="lf-glass-card rounded-3xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-forest-950 flex items-center gap-2">
                <MapPin className="h-4 w-4 text-emerald-700" />
                {isTe ? "మీ అసలు ఉపగ్రహ పొలం మ్యాప్" : "Interactive Satellite Farm Boundary"}
              </h2>
              <p className="text-xs text-forest-900/70">
                {selectedFarm.name} · {formatArea(selectedFarm.totalAreaAcres, preferences.areaUnit)} · {selectedFarm.district}, {selectedFarm.state}
              </p>
            </div>
            <Link
              href="/preview/farms"
              className="text-xs font-bold text-emerald-800 hover:text-emerald-950 inline-flex items-center gap-1"
            >
              {isTe ? "అన్ని పొలాలను నిర్వహించండి" : "Manage All Farms"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <FarmBoundaryMap
            farm={selectedFarm}
            heightClass="h-[320px]"
            onSaveBoundary={(pts, areaAcres, center) =>
              updateFarmBoundary(selectedFarm.id, pts, areaAcres, center)
            }
          />
        </section>
      )}

      <AddMyFarmModal open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}
