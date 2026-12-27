"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  CalendarDays,
  ChevronDown,
  CloudLightning,
  Droplets,
  FlaskConical,
  Info,
  MessageCircle,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Trash2,
  TrendingDown,
  TrendingUp,
  Volume2,
  VolumeX,
  Wallet,
} from "lucide-react";
import { ScenarioComparisonStage } from "@/components/simulation/ScenarioComparisonStage";
import { SoilCrossSection } from "@/components/simulation/SoilCrossSection";
import { TimelineScrubber } from "@/components/simulation/TimelineScrubber";
import { DataNotice } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAsyncData, useFarmContext, useVoice } from "@/hooks";
import {
  simulateCropSwitch,
  simulateFertilizer,
  simulateFinance,
  simulateIrrigation,
  simulateSowingDate,
  simulateWeatherRisk,
} from "@/lib/simulation/engine";
import { buildScenarioTimeline } from "@/lib/simulation/timeline";
import { localizeCropName } from "@/lib/i18n";
import { financeService, referenceDataService, simulationService, soilService } from "@/services";
import { GrowthStage, SimulationOutcome, SimulationType, SimulatorHandoff, SoilType } from "@/types";

const SCENARIOS: {
  id: SimulationType;
  label: string;
  labelTe: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "irrigation", label: "Irrigation", labelTe: "నీటి పారుదల", icon: Droplets },
  { id: "crop", label: "Crop Switch", labelTe: "పంట మార్పు", icon: Sprout },
  { id: "fertilizer", label: "Nutrients", labelTe: "ఎరువులు", icon: FlaskConical },
  { id: "weather", label: "Weather Risk", labelTe: "వాతావరణం", icon: CloudLightning },
  { id: "sowing", label: "Sowing Date", labelTe: "విత్తే తేదీ", icon: CalendarDays },
  { id: "finance", label: "Profit & Loss", labelTe: "లాభ నష్టాలు", icon: Wallet },
];

const CROP_OPTIONS = [
  "Cotton",
  "Rice (Paddy)",
  "Groundnut",
  "Maize",
  "Wheat",
  "Onion",
  "Soybean",
];
const STAGE_OPTIONS: GrowthStage[] = [
  "Land Prep",
  "Sowing",
  "Germination",
  "Vegetative",
  "Flowering",
  "Grain Filling",
  "Harvest",
];
const SOIL_OPTIONS: SoilType[] = [
  "Black Cotton (Regur)",
  "Alluvial",
  "Clay Loam",
  "Red Loamy",
  "Sandy Loam",
  "Laterite",
];

export function SimulateModule() {
  const { selectedFarm, language } = useFarmContext();
  const isTe = language === "te";
  const voice = useVoice(language);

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

  const ledgerState = useAsyncData(
    () => (selectedFarm ? financeService.listEntries(selectedFarm.id) : Promise.resolve([])),
    [selectedFarm?.id]
  );

  const savedState = useAsyncData(
    () => simulationService.listSaved(selectedFarm?.id),
    [selectedFarm?.id]
  );

  const [scenario, setScenario] = useState<SimulationType>("irrigation");

  // Shared visual context overrides (defaulted from real selectedFarm)
  const [cropOverride, setCropOverride] = useState<string>("");
  const [stageOverride, setStageOverride] = useState<GrowthStage | "">("");
  const [soilOverride, setSoilOverride] = useState<SoilType | "">("");
  const [horizonDays, setHorizonDays] = useState<number>(7);

  // Scenario parameters
  const [delayDays, setDelayDays] = useState(3);
  const [waterCutPct, setWaterCutPct] = useState(0);
  const [extraRainMm, setExtraRainMm] = useState(0);
  const [altFrequencyDays, setAltFrequencyDays] = useState(0);
  const [initialPaddyDepthMm, setInitialPaddyDepthMm] = useState(35);
  const [initialSoilMoisturePct, setInitialSoilMoisturePct] = useState(62);
  const [altCrop, setAltCrop] = useState("Rice (Paddy)");
  const [fertDelta, setFertDelta] = useState(0);
  const [weatherEvent, setWeatherEvent] = useState<"heavy_rain" | "heatwave" | "dry_spell">("heatwave");
  const [sowShift, setSowShift] = useState(14);
  const [costPct, setCostPct] = useState(10);
  const [pricePct, setPricePct] = useState(-10);
  const [yieldPct, setYieldPct] = useState(-10);

  // Timeline playback state
  const [activeDayIndex, setActiveDayIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [handoff, setHandoff] = useState<SimulatorHandoff | null>(null);

  // Hydrate structured context when coming from Crop Recommendation ("Simulate this crop")
  useEffect(() => {
    let active = true;
    void simulationService.getHandoff(selectedFarm?.id ?? null).then((h) => {
      if (!active || !h) return;
      setHandoff(h);
      const urlParams =
        typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
      const fromRec = urlParams?.get("from") === "recommend";
      const cropParam = urlParams?.get("crop") || h.selectedCrop.crop;
      if (fromRec && cropParam) {
        setScenario("crop");
        setAltCrop(cropParam);
        if (h.soil.moisturePct != null) {
          setInitialSoilMoisturePct(Math.max(25, Math.min(95, Math.round(h.soil.moisturePct))));
        }
        setActiveDayIndex(0);
        setIsPlaying(false);
      }
    });
    return () => {
      active = false;
    };
  }, [selectedFarm?.id]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setActiveDayIndex((prev) => (prev >= horizonDays ? 0 : prev + 1));
    }, 1500);
    return () => window.clearInterval(timer);
  }, [isPlaying, horizonDays]);

  useEffect(() => {
    if (activeDayIndex > horizonDays) {
      setActiveDayIndex(horizonDays);
    }
  }, [horizonDays, activeDayIndex]);

  const activeCrop = cropOverride || selectedFarm?.primaryCrop || "Cotton";
  const activeStage: GrowthStage =
    (stageOverride as GrowthStage) || selectedFarm?.growthStage || "Flowering";
  const activeSoil: SoilType = soilOverride || selectedFarm?.soilType || "Black Cotton (Regur)";

  const ledgerTotals = useMemo(() => {
    const entries = ledgerState.data ?? [];
    return {
      income: entries.filter((e) => e.type === "revenue").reduce((s, e) => s + e.amountInr, 0),
      expense: entries.filter((e) => e.type === "expense").reduce((s, e) => s + e.amountInr, 0),
    };
  }, [ledgerState.data]);

  const outcome: SimulationOutcome | null = useMemo(() => {
    if (!selectedFarm) return null;
    const effectiveFarm = {
      ...selectedFarm,
      primaryCrop: activeCrop,
      growthStage: activeStage,
      soilType: activeSoil,
    };
    const ctx = {
      farm: effectiveFarm,
      weather: weatherState.data ?? null,
      soilTest: soilState.data?.[0] ?? null,
      ledgerTotals,
    };

    if (scenario === "irrigation") {
      return simulateIrrigation(ctx, {
        delayDays,
        waterReductionPct: waterCutPct,
        extraRainMm,
      });
    }
    if (scenario === "crop") return simulateCropSwitch(ctx, { alternativeCrop: altCrop });
    if (scenario === "fertilizer") return simulateFertilizer(ctx, { doseChangePct: fertDelta });
    if (scenario === "weather") return simulateWeatherRisk(ctx, { event: weatherEvent });
    if (scenario === "sowing") return simulateSowingDate(ctx, { shiftDays: sowShift });
    return simulateFinance(ctx, {
      costChangePct: costPct,
      priceChangePct: pricePct,
      yieldChangePct: yieldPct,
    });
  }, [
    selectedFarm,
    activeCrop,
    activeStage,
    activeSoil,
    weatherState.data,
    soilState.data,
    ledgerTotals,
    scenario,
    delayDays,
    waterCutPct,
    extraRainMm,
    altCrop,
    fertDelta,
    weatherEvent,
    sowShift,
    costPct,
    pricePct,
    yieldPct,
  ]);

  // Synchronized 7-day timeline: Scenario A baseline stays FIXED from original farm/weather inputs!
  const timeline = useMemo(() => {
    if (!selectedFarm) return null;

    const effectiveDelay =
      scenario === "irrigation"
        ? delayDays
        : scenario === "weather" && weatherEvent === "dry_spell"
        ? 5
        : scenario === "weather" && weatherEvent === "heavy_rain"
        ? 7
        : 0;
    const effectiveExtraRain =
      scenario === "irrigation"
        ? extraRainMm
        : scenario === "weather" && weatherEvent === "heavy_rain"
        ? 65
        : 0;
    const effectiveCut = scenario === "irrigation" ? waterCutPct : 0;
    const effectiveFreq = scenario === "irrigation" ? altFrequencyDays : 0;

    // Pass heatwave boost strictly via altWeatherOverride so Scenario A baseline is NEVER mutated!
    const altWeatherOverride =
      scenario === "weather" && weatherEvent === "heatwave" && weatherState.data
        ? {
            ...weatherState.data,
            evapotranspirationMm: Number(
              ((weatherState.data.evapotranspirationMm || 4.2) * 1.45).toFixed(2)
            ),
          }
        : null;

    return buildScenarioTimeline({
      farm: selectedFarm,
      weather: weatherState.data ?? null,
      altWeatherOverride,
      // Baseline A ALWAYS stays on activeCrop; ONLY Scenario B switches crop in Crop Switch mode!
      cropOverride: activeCrop,
      altCropOverride: scenario === "crop" ? altCrop : activeCrop,
      stageOverride: activeStage,
      soilTypeOverride: activeSoil,
      horizonDays,
      delayDays: effectiveDelay,
      waterReductionPct: effectiveCut,
      extraRainMm: effectiveExtraRain,
      altFrequencyDays: effectiveFreq,
      initialPaddyDepthMm,
      initialSoilMoisturePct,
    });
  }, [
    selectedFarm,
    weatherState.data,
    scenario,
    altCrop,
    activeCrop,
    activeStage,
    activeSoil,
    horizonDays,
    delayDays,
    waterCutPct,
    extraRainMm,
    altFrequencyDays,
    weatherEvent,
    initialPaddyDepthMm,
    initialSoilMoisturePct,
  ]);

  // For Crop Switch comparison, also build a separate baseline timeline of the ORIGINAL crop
  const baselineDay = useMemo(() => {
    if (!timeline) return null;
    return timeline.baseline[Math.min(activeDayIndex, timeline.baseline.length - 1)];
  }, [timeline, activeDayIndex]);

  const alternativeDay = useMemo(() => {
    if (!timeline) return null;
    return timeline.alternative[Math.min(activeDayIndex, timeline.alternative.length - 1)];
  }, [timeline, activeDayIndex]);

  // Persist latest calculated simulation summary so Gemini AI sees BOTH recommendation & simulation
  useEffect(() => {
    if (!selectedFarm || !timeline || !outcome) return;
    const baseEnd = timeline.baseline[timeline.baseline.length - 1];
    const altEnd = timeline.alternative[timeline.alternative.length - 1];
    void simulationService.saveLastSimulation({
      farmId: selectedFarm.id,
      farmName: selectedFarm.name,
      scenarioType: scenario,
      baselineCrop: timeline.baselineProfile.displayName,
      alternativeCrop: timeline.alternativeProfile.displayName,
      baselineIsPaddy: timeline.baselineProfile.isPaddy,
      alternativeIsPaddy: timeline.alternativeProfile.isPaddy,
      horizonDays: timeline.horizonDays,
      baselineWaterLiters: baseEnd?.cumulativeWaterLiters ?? 0,
      alternativeWaterLiters: altEnd?.cumulativeWaterLiters ?? 0,
      waterSavedLiters: timeline.waterSavedLiters,
      peakDeficitDiffMm: timeline.peakDeficitDiffMm,
      baselineRootDepthCm: timeline.baselineProfile.rootDepthCm,
      alternativeRootDepthCm: timeline.alternativeProfile.rootDepthCm,
      baselineKc: baseEnd?.kc ?? 0,
      alternativeKc: altEnd?.kc ?? 0,
      summary: outcome.summary,
      assumptions: timeline.assumptions,
      limitations: timeline.limitations,
      recommendationId: handoff?.recommendationId,
      updatedAt: new Date().toISOString(),
    });
  }, [selectedFarm, timeline, outcome, scenario, handoff?.recommendationId]);

  function resetAll() {
    setCropOverride("");
    setStageOverride("");
    setSoilOverride("");
    setDelayDays(0);
    setWaterCutPct(0);
    setExtraRainMm(0);
    setAltFrequencyDays(0);
    setInitialPaddyDepthMm(35);
    setInitialSoilMoisturePct(62);
    setFertDelta(0);
    setSowShift(0);
    setCostPct(0);
    setPricePct(0);
    setYieldPct(0);
    setActiveDayIndex(0);
    setIsPlaying(false);
  }

  async function handleSave() {
    if (!outcome) return;
    const next = await simulationService.saveScenario(outcome);
    savedState.setData(next.filter((s) => s.farmId === selectedFarm?.id));
  }

  if (!selectedFarm) {
    return (
      <div className="rounded-3xl border-2 border-dashed border-earth-300 bg-card p-10 text-center space-y-2">
        <SlidersHorizontal className="h-10 w-10 mx-auto text-forest-700" />
        <h1 className="text-xl font-bold">
          {isTe ? "ముందుగా మీ పొలం జోడించండి" : "Add a farm first to simulate"}
        </h1>
        <p className="text-sm text-muted-foreground">
          Simulations run on your actual selected farm context.
        </p>
      </div>
    );
  }

  const baseTitle =
    scenario === "irrigation"
      ? isTe ? "ఈరోజే నీరు పెట్టడం" : "Irrigate Today"
      : scenario === "crop"
      ? `${localizeCropName(activeCrop, language)} (${isTe ? "ప్రస్తుత పంట" : "Current"})`
      : scenario === "weather"
      ? isTe ? "సాధారణ వాతావరణం" : "Normal Forecast"
      : isTe ? "ప్రస్తుత ప్రణాళిక" : "Current Plan";

  const altTitle =
    scenario === "irrigation"
      ? delayDays > 0
        ? isTe ? `${delayDays} రోజులు ఆలస్యం` : `Delay ${delayDays} Day${delayDays > 1 ? "s" : ""}`
        : waterCutPct > 0
        ? isTe ? `నీరు -${waterCutPct}% తగ్గింపు` : `Cut Water ${waterCutPct}%`
        : isTe ? "వర్షం జోడించి చూడటం" : `With +${extraRainMm} mm Rain`
      : scenario === "crop"
      ? `${localizeCropName(altCrop, language)} (${isTe ? "ప్రత్యామ్నాయ పంట" : "Alternative"})`
      : scenario === "weather"
      ? weatherEvent === "heavy_rain"
        ? isTe ? "భారీ వర్షం (+65 mm)" : "Heavy Rain (+65 mm)"
        : weatherEvent === "heatwave"
        ? isTe ? "వేడి గాలులు (+45% ET₀)" : "Heatwave (+45% ET₀)"
        : isTe ? "వర్షాభావ పరిస్థితి" : "Extended Dry Spell"
      : isTe ? "మార్పు చేసిన ప్రణాళిక" : "Adjusted Scenario";

  // Cumulative water reservoir visualization scaling
  const baseTotalL = timeline?.baseline[timeline.baseline.length - 1]?.cumulativeWaterLiters ?? 0;
  const altTotalL = timeline?.alternative[timeline.alternative.length - 1]?.cumulativeWaterLiters ?? 0;
  const maxTankL = Math.max(1, baseTotalL, altTotalL);
  const baseTankPct = Math.round((baseTotalL / maxTankL) * 100);
  const altTankPct = Math.round((altTotalL / maxTankL) * 100);
  const savedL = timeline?.waterSavedLiters ?? 0;

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-900/90 text-lime-200 px-3 py-1 text-[11px] font-bold tracking-wide mb-2 shadow-sm">
            <Sprout className="h-3.5 w-3.5" />
            {isTe ? "దృశ్య పొలం సిమ్యులేషన్ ల్యాబ్" : "Visual Farm Scenario Laboratory"}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-forest-950">
            {isTe
              ? "మీ పొలం భవిష్యత్తును ముందే చూడండి"
              : "See Two Possible Futures of Your Farm"}
          </h1>
          <p className="text-sm text-forest-900/75 mt-1">
            {selectedFarm.name} · {localizeCropName(activeCrop, language)} ·{" "}
            {activeStage} ·{" "}
            {selectedFarm.totalAreaAcres > 0 ? `${selectedFarm.totalAreaAcres} ac` : "area unset"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={timeline?.weatherSource === "open_meteo_live" ? "success" : "muted"}>
            {timeline?.weatherSource === "open_meteo_live"
              ? "Open-Meteo Live Weather"
              : "Sample Fallback Weather"}
          </Badge>
          <Badge variant="warning">
            {isTe ? "అంచనా మాత్రమే · అసలు పొలం మారదు" : "Simulated · Never alters real farm"}
          </Badge>
        </div>
      </div>

      {/* Recommendation Handoff Banner (preserves full ML context & quick crop switching!) */}
      {handoff && (
        <section className="rounded-3xl border border-emerald-300 bg-emerald-50/85 p-4 sm:p-5 space-y-3 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-950">
                <Sparkles className="h-4 w-4 text-emerald-700" />
                {isTe
                  ? "ML పంట సూచన నుండి సమాచారం వచ్చింది"
                  : `Loaded from ML Recommendation (${handoff.recommendationId})`}
              </div>
              <p className="text-[11.5px] text-emerald-900/80">
                Soil: pH {handoff.soil.ph ?? "—"}, N/P/K{" "}
                {handoff.soil.nitrogenKgHa ?? "—"}/{handoff.soil.phosphorusKgHa ?? "—"}/
                {handoff.soil.potassiumKgHa ?? "—"} ({handoff.soil.source})
                {handoff.weather.rainfallMm !== null
                  ? ` · Rainfall ${handoff.weather.rainfallMm} mm`
                  : ""}
                {handoff.missingFields.length > 0
                  ? ` · Missing: ${handoff.missingFields.join(", ")}`
                  : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" className="rounded-full bg-white text-xs font-bold" asChild>
                <Link href="/crop-intelligence">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {isTe ? "పంట సూచనలను మళ్లీ చూడండి" : "Review crop recommendations"}
                </Link>
              </Button>
              <Button variant="secondary" size="sm" className="rounded-full text-xs font-bold" asChild>
                <Link
                  href={`/assistant?q=${encodeURIComponent(
                    `Compare my recommended crops (${handoff.allRecommendations.map((r) => r.crop).join(", ")}) using my simulation results.`
                  )}`}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Ask Gemini
                </Link>
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-emerald-900/75">
              {isTe ? "సిఫార్సు పంటలను పోల్చండి:" : "Compare recommended crops:"}
            </span>
            {handoff.allRecommendations.map((rec, idx) => {
              const selected =
                scenario === "crop" && altCrop.toLowerCase() === rec.crop.toLowerCase();
              return (
                <button
                  key={rec.crop}
                  type="button"
                  onClick={() => {
                    setScenario("crop");
                    setAltCrop(rec.crop);
                    setActiveDayIndex(0);
                    setIsPlaying(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition ${
                    selected
                      ? "border-forest-800 bg-forest-800 text-white shadow-sm"
                      : "border-emerald-300 bg-white text-emerald-950 hover:bg-emerald-100"
                  }`}
                >
                  <span>#{idx + 1}</span>
                  <span>{localizeCropName(rec.crop, language)}</span>
                  <span className="opacity-75">{rec.scorePct}%</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* STAGE 1 — CHOOSE A FARMING DECISION */}
      <section className="rounded-3xl border border-white/75 bg-white/82 backdrop-blur-md p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-forest-900 text-lime-200 text-xs font-bold">
              1
            </span>
            <h2 className="text-base font-bold text-forest-950">
              {isTe ? "నిర్ణయం & అంచనాలను ఎంచుకోండి" : "Choose a Farming Decision"}
            </h2>
          </div>
          <Button variant="ghost" size="sm" onClick={resetAll} className="text-xs font-semibold">
            <RotateCcw className="h-3.5 w-3.5" />
            {isTe ? "రీసెట్" : "Reset"}
          </Button>
        </div>

        {/* 6 Scenario Picker Pills */}
        <div className="flex flex-wrap gap-2">
          {SCENARIOS.map((sc) => {
            const Icon = sc.icon;
            const active = scenario === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  setScenario(sc.id);
                  setActiveDayIndex(0);
                  setIsPlaying(false);
                }}
                className={`inline-flex items-center gap-2 rounded-full border-2 px-4 py-2 text-xs sm:text-sm font-bold transition-all ${
                  active
                    ? "border-forest-800 bg-forest-800 text-white shadow-sm"
                    : "border-emerald-950/12 bg-white/85 text-forest-950 hover:border-emerald-700/50"
                }`}
              >
                <Icon className="h-4 w-4" />
                {isTe ? sc.labelTe : sc.label}
              </button>
            );
          })}
        </div>

        {/* Shared Crop / Stage / Soil / Horizon Controls */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-1">
          <label className="space-y-1 text-[11px] font-bold text-forest-900/75">
            <span>{isTe ? "పంట" : "Crop"}</span>
            <select
              value={activeCrop}
              onChange={(e) => setCropOverride(e.target.value)}
              className="w-full h-9 rounded-xl border border-emerald-950/15 bg-white px-2.5 text-xs font-semibold text-forest-950"
            >
              {CROP_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {localizeCropName(c, language)}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-[11px] font-bold text-forest-900/75">
            <span>{isTe ? "పెరుగుదల దశ" : "Growth Stage"}</span>
            <select
              value={activeStage}
              onChange={(e) => setStageOverride(e.target.value as GrowthStage)}
              className="w-full h-9 rounded-xl border border-emerald-950/15 bg-white px-2.5 text-xs font-semibold text-forest-950"
            >
              {STAGE_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-[11px] font-bold text-forest-900/75">
            <span>{isTe ? "మట్టి రకం" : "Soil Type"}</span>
            <select
              value={activeSoil}
              onChange={(e) => setSoilOverride(e.target.value as SoilType)}
              className="w-full h-9 rounded-xl border border-emerald-950/15 bg-white px-2.5 text-xs font-semibold text-forest-950"
            >
              {SOIL_OPTIONS.map((so) => (
                <option key={so} value={so}>
                  {so}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-[11px] font-bold text-forest-900/75">
            <span>{isTe ? "కాలపరిమితి" : "Horizon"}</span>
            <select
              value={horizonDays}
              onChange={(e) => setHorizonDays(Number(e.target.value))}
              className="w-full h-9 rounded-xl border border-emerald-950/15 bg-white px-2.5 text-xs font-semibold text-forest-950"
            >
              <option value={3}>3 Days</option>
              <option value={5}>5 Days</option>
              <option value={7}>7 Days</option>
            </select>
          </label>
        </div>

        {/* Scenario-Specific Interactive Parameters */}
        <div className="rounded-2xl bg-[#f5f8f4] border border-emerald-950/10 p-4">
          {scenario === "irrigation" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
              <div>
                <div className="flex justify-between font-bold text-forest-950 mb-1">
                  <span>{isTe ? "తడి ఆలస్యం" : "Delay Irrigation"}</span>
                  <span className="tabular-nums text-emerald-800">{delayDays} d</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={7}
                  value={delayDays}
                  onChange={(e) => setDelayDays(Number(e.target.value))}
                  className="w-full accent-forest-800"
                />
              </div>

              <div>
                <div className="flex justify-between font-bold text-forest-950 mb-1">
                  <span>{isTe ? "నీటి తగ్గింపు" : "Reduce Water"}</span>
                  <span className="tabular-nums text-emerald-800">{waterCutPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={5}
                  value={waterCutPct}
                  onChange={(e) => setWaterCutPct(Number(e.target.value))}
                  className="w-full accent-forest-800"
                />
              </div>

              <div>
                <div className="flex justify-between font-bold text-forest-950 mb-1">
                  <span>{isTe ? "తడుల విరామం" : "Water Frequency"}</span>
                  <span className="tabular-nums text-emerald-800">
                    {altFrequencyDays === 0 ? "Auto" : `Every ${altFrequencyDays}d`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={1}
                  value={altFrequencyDays}
                  onChange={(e) => setAltFrequencyDays(Number(e.target.value))}
                  className="w-full accent-emerald-700"
                />
              </div>

              <div>
                <div className="flex justify-between font-bold text-forest-950 mb-1">
                  <span>{isTe ? "అదనపు వర్షం" : "Extra Rainfall"}</span>
                  <span className="tabular-nums text-sky-700">+{extraRainMm} mm</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={5}
                  value={extraRainMm}
                  onChange={(e) => setExtraRainMm(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>

              {timeline?.isPaddy ? (
                <div>
                  <div className="flex justify-between font-bold text-forest-950 mb-1">
                    <span>{isTe ? "ప్రారంభ నీటి మట్టం" : "Starting Paddy Depth"}</span>
                    <span className="tabular-nums text-sky-800">{initialPaddyDepthMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    step={5}
                    value={initialPaddyDepthMm}
                    onChange={(e) => setInitialPaddyDepthMm(Number(e.target.value))}
                    className="w-full accent-sky-700"
                  />
                </div>
              ) : (
                <div>
                  <div className="flex justify-between font-bold text-forest-950 mb-1">
                    <span>{isTe ? "ప్రారంభ తేమ (అంచనా)" : "Starting Soil Moisture"}</span>
                    <span className="tabular-nums text-amber-800">~{initialSoilMoisturePct}%</span>
                  </div>
                  <input
                    type="range"
                    min={25}
                    max={95}
                    step={5}
                    value={initialSoilMoisturePct}
                    onChange={(e) => setInitialSoilMoisturePct(Number(e.target.value))}
                    className="w-full accent-amber-700"
                  />
                </div>
              )}
            </div>
          )}

          {scenario === "crop" && (
            <div className="flex flex-wrap gap-2">
              {CROP_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAltCrop(c)}
                  className={`rounded-full border-2 px-4 py-1.5 text-xs font-bold transition ${
                    altCrop === c
                      ? "border-forest-800 bg-forest-800 text-white"
                      : "border-emerald-950/15 bg-white text-forest-950 hover:border-emerald-600"
                  }`}
                >
                  {localizeCropName(c, language)}
                </button>
              ))}
            </div>
          )}

          {scenario === "fertilizer" && (
            <div className="max-w-md space-y-1.5 text-xs">
              <div className="flex justify-between font-bold text-forest-950">
                <span>{isTe ? "ఎరువు మోతాదు మార్పు" : "Nutrient Dose Shift"}</span>
                <span className="tabular-nums">{fertDelta >= 0 ? "+" : ""}{fertDelta}%</span>
              </div>
              <input
                type="range"
                min={-35}
                max={45}
                step={5}
                value={fertDelta}
                onChange={(e) => setFertDelta(Number(e.target.value))}
                className="w-full accent-forest-800"
              />
            </div>
          )}

          {scenario === "weather" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { id: "heavy_rain", en: "Heavy Rainfall (+65 mm)", te: "భారీ వర్షం (+65 mm)" },
                { id: "heatwave", en: "Heatwave (+45% ET₀)", te: "వేడి గాలులు (+45% ET₀)" },
                { id: "dry_spell", en: "10-Day Dry Spell", te: "10 రోజుల వర్షాభావం" },
              ].map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setWeatherEvent(w.id as typeof weatherEvent)}
                  className={`rounded-xl border-2 px-3.5 py-2.5 text-xs font-bold transition ${
                    weatherEvent === w.id
                      ? "border-amber-600 bg-amber-50 text-amber-950"
                      : "border-emerald-950/12 bg-white text-forest-950"
                  }`}
                >
                  {isTe ? w.te : w.en}
                </button>
              ))}
            </div>
          )}

          {scenario === "sowing" && (
            <div className="max-w-md space-y-1.5 text-xs">
              <div className="flex justify-between font-bold text-forest-950">
                <span>{isTe ? "విత్తే తేదీ మార్పు" : "Shift Sowing Date"}</span>
                <span className="tabular-nums">{sowShift >= 0 ? "+" : ""}{sowShift} days</span>
              </div>
              <input
                type="range"
                min={-21}
                max={21}
                step={3}
                value={sowShift}
                onChange={(e) => setSowShift(Number(e.target.value))}
                className="w-full accent-forest-800"
              />
            </div>
          )}

          {scenario === "finance" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <div className="flex justify-between font-bold mb-1">
                  <span>{isTe ? "ఖర్చుల మార్పు" : "Input Costs"}</span>
                  <span className="tabular-nums">{costPct >= 0 ? "+" : ""}{costPct}%</span>
                </div>
                <input
                  type="range"
                  min={-25}
                  max={40}
                  step={5}
                  value={costPct}
                  onChange={(e) => setCostPct(Number(e.target.value))}
                  className="w-full accent-amber-600"
                />
              </div>
              <div>
                <div className="flex justify-between font-bold mb-1">
                  <span>{isTe ? "మార్కెట్ ధర" : "Market Price"}</span>
                  <span className="tabular-nums">{pricePct >= 0 ? "+" : ""}{pricePct}%</span>
                </div>
                <input
                  type="range"
                  min={-35}
                  max={35}
                  step={5}
                  value={pricePct}
                  onChange={(e) => setPricePct(Number(e.target.value))}
                  className="w-full accent-forest-800"
                />
              </div>
              <div>
                <div className="flex justify-between font-bold mb-1">
                  <span>{isTe ? "దిగుబడి మార్పు" : "Expected Yield"}</span>
                  <span className="tabular-nums">{yieldPct >= 0 ? "+" : ""}{yieldPct}%</span>
                </div>
                <input
                  type="range"
                  min={-35}
                  max={25}
                  step={5}
                  value={yieldPct}
                  onChange={(e) => setYieldPct(Number(e.target.value))}
                  className="w-full accent-forest-800"
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* STAGE 2 — VISUALIZE THE POSSIBLE FUTURE OF THE FARM */}
      {timeline && baselineDay && alternativeDay && (
        <section className="rounded-3xl border border-white/75 bg-white/85 backdrop-blur-md p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-forest-900 text-lime-200 text-xs font-bold">
                2
              </span>
              <div>
                <h2 className="text-base font-bold text-forest-950">
                  {isTe
                    ? "మీ పొలం ఎలా మారుతుందో చూడండి"
                    : "Visualize Possible Futures Side by Side"}
                </h2>
                <p className="text-[11px] text-forest-900/65">
                  {timeline.isPaddy
                    ? isTe
                      ? "వరి నీటి సమతుల్యత మోడల్: వర్షం + తడి − ETc − ఇంకుడు (percolation) − సీపేజ్"
                      : `Paddy Water Balance: Rain + Irrigation − ETc − Percolation (${timeline.percolationRateMmDay} mm/d) − Seepage (${timeline.seepageRateMmDay} mm/d)`
                    : isTe
                    ? "వేరు ప్రాంత తేమ మోడల్: FAO-56 ETc మరియు నేల సామర్థ్యం ఆధారంగా"
                    : `Root-Zone Water Balance: FAO-56 ETc vs ${timeline.availableWaterCapacityMm} mm estimated capacity (${timeline.soilType})`}
                </p>
              </div>
            </div>
            <Badge variant="secondary">
              {timeline.isPaddy ? "Paddy Standing-Water Model" : "Upland Root-Zone Model"}
            </Badge>
          </div>

          {/* Synchronized Side-by-Side / Interactive Split Slider */}
          <ScenarioComparisonStage
            baselineDay={baselineDay}
            alternativeDay={alternativeDay}
            isPaddy={timeline.isPaddy}
            cropName={timeline.cropName}
            baselineProfile={timeline.baselineProfile}
            alternativeProfile={timeline.alternativeProfile}
            growthStage={timeline.growthStage}
            baselineTitle={baseTitle}
            alternativeTitle={altTitle}
            language={language}
          />

          {/* Interactive Timeline Scrubber */}
          <TimelineScrubber
            baseline={timeline.baseline}
            alternative={timeline.alternative}
            activeDayIndex={activeDayIndex}
            onSelectDay={(idx) => {
              setIsPlaying(false);
              setActiveDayIndex(idx);
            }}
            isPlaying={isPlaying}
            onTogglePlay={() => setIsPlaying((p) => !p)}
            language={language}
          />

          {/* Synchronized Dual Scientific Soil Moisture Cross-Sections */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <SoilCrossSection
              day={baselineDay}
              isPaddy={baselineDay.isPaddy}
              cropName={baselineDay.cropName}
              cropProfile={timeline.baselineProfile}
              label={isTe ? `సందర్భం A — ${baseTitle} (స్థిరం)` : `Scenario A — ${baseTitle} (Locked Baseline)`}
              soilLabel={timeline.soilType}
              language={language}
            />
            <SoilCrossSection
              day={alternativeDay}
              isPaddy={alternativeDay.isPaddy}
              cropName={alternativeDay.cropName}
              cropProfile={timeline.alternativeProfile}
              label={isTe ? `సందర్భం B — ${altTitle}` : `Scenario B — ${altTitle}`}
              soilLabel={timeline.soilType}
              language={language}
            />
          </div>

          {/* Crisp Delta Strip comparing Scenario B vs Locked Baseline A at the selected day */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs">
            <div className="rounded-xl bg-[#f5f8f4] border border-emerald-950/10 p-2.5">
              <div className="text-[10px] font-semibold text-forest-900/65">
                {timeline.isPaddy ? "Δ Standing Depth" : "Δ Root Moisture"}
              </div>
              <div className="text-sm font-bold tabular-nums text-forest-950 mt-0.5">
                {timeline.isPaddy
                  ? `${Math.round(alternativeDay.standingWaterMm - baselineDay.standingWaterMm) >= 0 ? "+" : ""}${Math.round(alternativeDay.standingWaterMm - baselineDay.standingWaterMm)} mm`
                  : `${alternativeDay.rootZonePct - baselineDay.rootZonePct >= 0 ? "+" : ""}${alternativeDay.rootZonePct - baselineDay.rootZonePct}%`}
              </div>
            </div>
            <div className="rounded-xl bg-[#f5f8f4] border border-emerald-950/10 p-2.5">
              <div className="text-[10px] font-semibold text-forest-900/65">Δ Water to Date</div>
              <div className="text-sm font-bold tabular-nums text-sky-800 mt-0.5">
                {alternativeDay.cumulativeWaterLiters - baselineDay.cumulativeWaterLiters >= 0 ? "+" : ""}
                {(alternativeDay.cumulativeWaterLiters - baselineDay.cumulativeWaterLiters).toLocaleString("en-IN")} L
              </div>
            </div>
            <div className="rounded-xl bg-[#f5f8f4] border border-emerald-950/10 p-2.5">
              <div className="text-[10px] font-semibold text-forest-900/65">Δ Daily ET₀</div>
              <div className="text-sm font-bold tabular-nums text-amber-800 mt-0.5">
                {Number((alternativeDay.et0Mm - baselineDay.et0Mm).toFixed(1)) >= 0 ? "+" : ""}
                {(alternativeDay.et0Mm - baselineDay.et0Mm).toFixed(1)} mm/d
              </div>
            </div>
            <div className="rounded-xl bg-[#f5f8f4] border border-emerald-950/10 p-2.5">
              <div className="text-[10px] font-semibold text-forest-900/65">Δ Cum. Deficit</div>
              <div className="text-sm font-bold tabular-nums text-forest-950 mt-0.5">
                {Number((alternativeDay.cumulativeDeficitMm - baselineDay.cumulativeDeficitMm).toFixed(1)) >= 0 ? "+" : ""}
                {(alternativeDay.cumulativeDeficitMm - baselineDay.cumulativeDeficitMm).toFixed(1)} mm
              </div>
            </div>
          </div>
        </section>
      )}

      {/* STAGE 3 — UNDERSTAND & COMPARE THE CONSEQUENCES */}
      {outcome && timeline && (
        <section className="rounded-3xl border border-white/75 bg-white/85 backdrop-blur-md p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-forest-900 text-lime-200 text-xs font-bold">
                3
              </span>
              <div>
                <h2 className="text-base font-bold text-forest-950">
                  {isTe ? "ఫలితాలు & పోలికను అర్థం చేసుకోండి" : "Understand & Compare Consequences"}
                </h2>
                <p className="text-[11px] text-forest-900/65">
                  {isTe ? outcome.titleTe : outcome.title}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="rounded-full bg-white/90"
                onClick={() =>
                  voice.speak(isTe ? outcome.summaryTe : outcome.summary, "sim_read")
                }
              >
                {voice.speakingId === "sim_read" && voice.isSpeaking ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
                {isTe ? "వినండి" : "Listen"}
              </Button>
              <Button size="sm" className="rounded-full font-bold" onClick={() => void handleSave()}>
                <Bookmark className="h-4 w-4" />
                {isTe ? "సేవ్ చేయండి" : "Save Scenario"}
              </Button>
            </div>
          </div>

          {/* Plain-language takeaway */}
          <p className="text-sm leading-relaxed text-forest-950 bg-emerald-50/80 border border-emerald-200/80 rounded-2xl p-4 font-medium">
            {isTe ? outcome.summaryTe : outcome.summary}
          </p>

          {/* Visual Resource Comparison: Water Reservoirs + Risk Indicator */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Visual Water Reservoir Tanks */}
            <div className="lg:col-span-6 rounded-2xl border border-emerald-950/10 bg-[#faf9f5] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-forest-950 inline-flex items-center gap-1.5">
                  <Droplets className="h-4 w-4 text-sky-600" />
                  {isTe ? `${horizonDays} రోజుల నీటి వినియోగం` : `${horizonDays}-Day Water Reservoir Used`}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    savedL > 0
                      ? "bg-emerald-100 text-emerald-900"
                      : savedL < 0
                      ? "bg-amber-100 text-amber-900"
                      : "bg-stone-200 text-stone-800"
                  }`}
                >
                  {savedL > 0 ? (
                    <TrendingDown className="h-3 w-3" />
                  ) : savedL < 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : null}
                  {savedL > 0
                    ? `${savedL.toLocaleString("en-IN")} L saved`
                    : savedL < 0
                    ? `${Math.abs(savedL).toLocaleString("en-IN")} L more`
                    : "Same total"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-1">
                {/* Tank A */}
                <div className="space-y-1.5 text-center">
                  <div className="relative mx-auto h-28 w-20 rounded-2xl border-2 border-sky-900/20 bg-sky-50/70 overflow-hidden shadow-inner">
                    <div
                      className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-sky-700 via-sky-500 to-sky-300 transition-all duration-700"
                      style={{ height: `${baseTankPct}%` }}
                    />
                  </div>
                  <div className="text-[11px] font-bold text-forest-950">Scenario A</div>
                  <div className="text-[11px] font-semibold text-forest-900/70 tabular-nums">
                    {baseTotalL.toLocaleString("en-IN")} L
                  </div>
                </div>

                {/* Tank B */}
                <div className="space-y-1.5 text-center">
                  <div className="relative mx-auto h-28 w-20 rounded-2xl border-2 border-emerald-900/20 bg-emerald-50/60 overflow-hidden shadow-inner">
                    <div
                      className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-emerald-700 via-teal-500 to-sky-300 transition-all duration-700"
                      style={{ height: `${altTankPct}%` }}
                    />
                  </div>
                  <div className="text-[11px] font-bold text-forest-950">Scenario B</div>
                  <div className="text-[11px] font-semibold text-forest-900/70 tabular-nums">
                    {altTotalL.toLocaleString("en-IN")} L
                  </div>
                </div>
              </div>
            </div>

            {/* Key Consequences & Visual Risk Indicator */}
            <div className="lg:col-span-6 rounded-2xl border border-emerald-950/10 bg-[#faf9f5] p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-forest-950 inline-flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    {isTe ? "ముఖ్య ప్రభావాలు" : "Likely Consequences"}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      timeline.peakDeficitDiffMm > 10
                        ? "bg-amber-100 text-amber-900"
                        : "bg-emerald-100 text-emerald-900"
                    }`}
                  >
                    {timeline.peakDeficitDiffMm > 10
                      ? isTe ? "మధ్యస్థ–ఎక్కువ ప్రమాదం" : "Elevated Moisture Risk"
                      : isTe ? "తక్కువ ప్రమాదం" : "Manageable Balance"}
                  </span>
                </div>
                <ul className="space-y-1.5 text-xs text-forest-900/85">
                  {(isTe ? outcome.consequencesTe : outcome.consequences).map((c) => (
                    <li key={c} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-600 shrink-0" />
                      <span className="leading-relaxed">{c}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl bg-white border border-emerald-950/10 px-3 py-2 text-[11px] text-forest-900/75 flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0" />
                <span>{outcome.confidenceNote}</span>
              </div>
            </div>
          </div>

          {/* Expandable Detailed Numbers, Assumptions & Limitations (Numbers kept secondary!) */}
          <div className="rounded-2xl border border-emerald-950/10 bg-white/80 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              aria-expanded={showDetails}
              className="flex w-full items-center justify-between px-4 py-3 text-xs font-bold text-forest-950 hover:bg-emerald-50/50 transition"
            >
              <span className="inline-flex items-center gap-2">
                <Info className="h-4 w-4 text-emerald-700" />
                {isTe
                  ? "వివరణాత్మక సంఖ్యలు, అంచనాలు & పరిమితులు"
                  : "Detailed Numbers, Assumptions & Model Limitations"}
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${showDetails ? "rotate-180" : ""}`}
              />
            </button>

            {showDetails && (
              <div className="border-t border-emerald-950/10 p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {outcome.metrics.map((m) => (
                    <div
                      key={m.label}
                      className={`rounded-xl border p-3 text-xs space-y-1 ${
                        m.tone === "caution"
                          ? "border-amber-300 bg-amber-50/60"
                          : m.tone === "good"
                          ? "border-emerald-200 bg-emerald-50/50"
                          : "border-border bg-white"
                      }`}
                    >
                      <div className="text-[10.5px] font-semibold text-muted-foreground">
                        {isTe ? m.labelTe : m.label}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        Baseline: <strong className="text-foreground">{m.baseline}</strong>
                      </div>
                      <div className="text-sm font-bold text-foreground tabular-nums">
                        → {m.simulated}
                      </div>
                      {m.delta && (
                        <div className="text-[10.5px] font-bold text-emerald-800">{m.delta}</div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] text-forest-900/80">
                  <div className="rounded-xl bg-[#f5f8f4] p-3 space-y-1">
                    <div className="font-bold text-forest-950">Model Assumptions</div>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {[...outcome.assumptions, ...timeline.assumptions].map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl bg-amber-50/60 border border-amber-200/70 p-3 space-y-1">
                    <div className="font-bold text-amber-950">Missing Data & Limitations</div>
                    <ul className="list-disc pl-4 space-y-0.5 text-amber-950/90">
                      {[...outcome.missingData, ...timeline.limitations].map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Saved Scenarios */}
      {(savedState.data ?? []).length > 0 && (
        <div className="rounded-3xl border border-white/75 bg-white/82 backdrop-blur-md p-5 space-y-3 shadow-sm">
          <h2 className="text-base font-bold text-forest-950">
            {isTe ? "సేవ్ చేసిన అంచనాలు" : "Saved Scenarios"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(savedState.data ?? []).map((s) => (
              <div
                key={s.id}
                className="rounded-2xl border border-emerald-950/10 p-3.5 text-xs space-y-1.5 bg-white/90"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-forest-950">{isTe ? s.titleTe : s.title}</div>
                  <button
                    type="button"
                    onClick={async () =>
                      savedState.setData(await simulationService.deleteScenario(s.id))
                    }
                    aria-label="Remove scenario"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                  </button>
                </div>
                <p className="text-muted-foreground leading-relaxed">
                  {isTe ? s.summaryTe : s.summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <DataNotice tone="info">
        Every visual layer (water depth, channel flow, rain streaks, soil darkening, and water tanks)
        is driven directly by the underlying daily water-balance calculation using available weather
        and farmer-entered assumptions — never decorative fake sensor readings.
      </DataNotice>
    </div>
  );
}
