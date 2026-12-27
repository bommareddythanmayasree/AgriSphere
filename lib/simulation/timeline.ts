import { calculateIrrigationNeed, getCropLifecycle } from "@/lib/agronomy/engine";
import { CropSimProfile, resolveCropSimProfile } from "@/lib/simulation/cropProfiles";
import { Farm, GrowthStage, WeatherSnapshot } from "@/types";

export interface DailyWaterState {
  dayIndex: number;
  dayLabel: string;
  date: string;
  cropKey: CropSimProfile["cropKey"];
  cropName: string;
  rootDepthCm: number;
  kc: number;
  isPaddy: boolean;
  et0Mm: number;
  etcMm: number;
  rainMm: number;
  effectiveRainMm: number;
  irrigationAppliedMm: number;
  irrigationGrossLiters: number;
  cumulativeWaterLiters: number;
  percolationMm: number;
  seepageMm: number;
  overflowMm: number;
  standingWaterMm: number;
  rootZonePct: number;
  surfaceWetnessPct: number;
  deepMoisturePct: number;
  availableWaterCapacityMm: number;
  stressThresholdPct: number;
  cumulativeDeficitMm: number;
  stressState: "optimal" | "watch" | "water_stress" | "waterlogged";
  isIrrigating: boolean;
  noteEn: string;
  noteTe: string;
}

export interface TimelineComparisonResult {
  isPaddy: boolean;
  baselineProfile: CropSimProfile;
  alternativeProfile: CropSimProfile;
  horizonDays: number;
  cropName: string;
  growthStage: GrowthStage;
  soilType: string;
  areaAcres: number;
  weatherSource: "open_meteo_live" | "illustrative_fallback";
  availableWaterCapacityMm: number;
  percolationRateMmDay: number;
  seepageRateMmDay: number;
  irrigationEfficiency: number;
  baseline: DailyWaterState[];
  alternative: DailyWaterState[];
  waterSavedLiters: number;
  peakDeficitDiffMm: number;
  minStandingWaterDiffMm: number;
  assumptions: string[];
  limitations: string[];
}

export interface TimelineParams {
  farm: Farm;
  weather: WeatherSnapshot | null;
  cropOverride?: string;
  /** Optional independent crop override strictly for Scenario B (Crop Switch mode!). */
  altCropOverride?: string;
  stageOverride?: GrowthStage;
  soilTypeOverride?: string;
  horizonDays: number;
  delayDays: number;
  waterReductionPct: number;
  extraRainMm: number;
  initialPaddyDepthMm: number;
  initialSoilMoisturePct: number;
  altFrequencyDays?: number;
  altWeatherOverride?: WeatherSnapshot | null;
}

function getSoilHydraulics(soilType?: string): {
  /** Total available water holding capacity (mm water per meter of soil depth). */
  tawMmPerMeter: number;
  percolationMmDay: number;
  seepageMmDay: number;
  label: string;
} {
  const s = (soilType ?? "").toLowerCase();
  if (s.includes("black") || s.includes("regur") || s.includes("clay")) {
    return { tawMmPerMeter: 165, percolationMmDay: 2.0, seepageMmDay: 1.0, label: "Black Cotton / Clay (slow drainage)" };
  }
  if (s.includes("sandy") || s.includes("red") || s.includes("laterite")) {
    return { tawMmPerMeter: 95, percolationMmDay: 5.5, seepageMmDay: 2.5, label: "Red / Sandy Loam (faster drainage)" };
  }
  return { tawMmPerMeter: 135, percolationMmDay: 3.5, seepageMmDay: 1.5, label: "Alluvial / Medium Loam (moderate)" };
}

function getIrrigationEfficiency(method: Farm["primaryIrrigation"]): number {
  if (method === "Drip") return 0.9;
  if (method === "Sprinkler") return 0.75;
  if (method === "Rainfed") return 1.0;
  return 0.55;
}

function getStageRootFactor(stage: GrowthStage): number {
  if (stage === "Land Prep" || stage === "Sowing") return 0.45;
  if (stage === "Germination") return 0.55;
  if (stage === "Vegetative") return 0.85;
  if (stage === "Flowering" || stage === "Grain Filling") return 1.0;
  return 0.8;
}

function simulateSingleBranch(
  params: TimelineParams,
  branch: "baseline" | "alternative"
): DailyWaterState[] {
  const { farm, weather } = params;
  const cropName =
    branch === "alternative" && params.altCropOverride
      ? params.altCropOverride
      : params.cropOverride || farm.primaryCrop || "Cotton";
  const stage: GrowthStage = params.stageOverride || farm.growthStage || "Vegetative";
  const soilType = params.soilTypeOverride || farm.soilType;

  const profile = resolveCropSimProfile(cropName);
  const lifecycle = getCropLifecycle(cropName);
  const isPaddy = profile.isPaddy;
  const areaAcres = Math.max(farm.totalAreaAcres, 1);
  const efficiency = getIrrigationEfficiency(farm.primaryIrrigation);
  const hydraulics = getSoilHydraulics(soilType);

  // Real physical AWC = soil TAW (mm/m) * effective root depth (m) * stage root factor!
  const effectiveRootM = (profile.rootDepthCm / 100) * getStageRootFactor(stage);
  const effectiveAwc = Math.max(24, Math.round(hydraulics.tawMmPerMeter * effectiveRootM));
  // FAO-56 readily available water threshold: stress begins below (1 - p) * 100%
  const stressThresholdPct = Math.round((1 - profile.depletionFractionP) * 100);
  const watchThresholdPct = Math.min(88, stressThresholdPct + 14);

  const branchWeather =
    branch === "alternative" && params.altWeatherOverride
      ? params.altWeatherOverride
      : weather;
  const baseEt0 =
    branchWeather?.evapotranspirationMm && branchWeather.evapotranspirationMm > 0
      ? branchWeather.evapotranspirationMm
      : 4.2;

  const days: DailyWaterState[] = [];
  let standingWaterMm = isPaddy ? Math.max(0, Math.min(100, params.initialPaddyDepthMm)) : 0;
  let rootWaterMm = isPaddy
    ? effectiveAwc
    : effectiveAwc * (Math.max(15, Math.min(100, params.initialSoilMoisturePct)) / 100);
  let deepMoisturePct = isPaddy ? 88 : Math.min(92, Math.max(38, params.initialSoilMoisturePct - 6));
  let cumulativeLiters = 0;
  let cumulativeDeficitMm = 0;

  const extraRain = branch === "alternative" ? Math.max(0, params.extraRainMm) : 0;
  const delay = branch === "alternative" ? Math.max(0, params.delayDays) : 0;
  const appliedScale = branch === "alternative" ? Math.max(0.2, 1 - params.waterReductionPct / 100) : 1;
  const freqDays = branch === "alternative" ? Math.max(0, params.altFrequencyDays ?? 0) : 0;

  const baseCalc = calculateIrrigationNeed({
    cropName,
    stage,
    areaAcres,
    et0MmPerDay: baseEt0,
    forecastRainMmNext48h: 0,
    irrigationMethod: farm.primaryIrrigation,
  });

  for (let i = 0; i <= params.horizonDays; i++) {
    const forecast = branchWeather?.forecast7Day?.[i];
    const dayLabel =
      i === 0
        ? "Today"
        : i === 1
        ? "Tomorrow"
        : forecast?.dayLabel ?? `Day ${i}`;
    const date =
      forecast?.date ??
      new Date(Date.now() + i * 86_400_000).toISOString().slice(0, 10);

    const tempScale = forecast ? Math.max(0.75, Math.min(1.25, forecast.tempMaxC / 31)) : 1;
    const et0Mm = Number((baseEt0 * tempScale).toFixed(2));
    const etcMm = Number((et0Mm * baseCalc.kc).toFixed(2));

    const bonusRain = i === 0 ? extraRain * 0.6 : i === 1 ? extraRain * 0.4 : 0;
    const rainMm = Number(((forecast?.rainMm ?? 0) + bonusRain).toFixed(1));
    const effectiveRainMm = Number((rainMm * (isPaddy ? 0.9 : 0.72)).toFixed(1));

    let irrigationAppliedMm = 0;
    let percolationMm = 0;
    let seepageMm = 0;
    let overflowMm = 0;
    let stressState: DailyWaterState["stressState"] = "optimal";
    let noteEn = "";
    let noteTe = "";
    const canIrrigate = farm.primaryIrrigation !== "Rainfed";

    if (isPaddy) {
      percolationMm = standingWaterMm > 0 ? hydraulics.percolationMmDay : hydraulics.percolationMmDay * 0.35;
      seepageMm = standingWaterMm > 0 ? hydraulics.seepageMmDay : 0.4;

      const scheduledNow =
        freqDays > 0 ? i >= delay && (i - delay) % freqDays === 0 : i === delay;
      const refillTriggered =
        freqDays === 0 && i > delay && standingWaterMm < 15 && effectiveRainMm < 10;

      if (canIrrigate && (scheduledNow || refillTriggered)) {
        const targetRefill = Math.max(12, Math.min(55, 50 - standingWaterMm));
        irrigationAppliedMm = Number((targetRefill * appliedScale).toFixed(1));
      }

      standingWaterMm =
        standingWaterMm + effectiveRainMm + irrigationAppliedMm - etcMm - percolationMm - seepageMm;

      if (standingWaterMm > 100) {
        overflowMm = Number((standingWaterMm - 100).toFixed(1));
        standingWaterMm = 100;
      }

      if (standingWaterMm < 0) {
        const shortfall = Math.abs(standingWaterMm);
        rootWaterMm = Math.max(0, rootWaterMm - shortfall);
        cumulativeDeficitMm += shortfall;
        standingWaterMm = 0;
      } else {
        rootWaterMm = Math.min(effectiveAwc, rootWaterMm + Math.min(8, percolationMm * 0.6));
      }

      deepMoisturePct = Math.min(98, Math.max(45, deepMoisturePct + (percolationMm * 0.5 - 0.8)));

      const displayedDepthMm = Math.round(Number(standingWaterMm.toFixed(1)));
      const rootZonePct = Math.round((rootWaterMm / effectiveAwc) * 100);
      if (overflowMm > 5 || standingWaterMm >= 90) {
        stressState = "waterlogged";
        noteEn = `High standing water (${displayedDepthMm} mm) — spillway drainage recommended.`;
        noteTe = `పొలంలో ఎక్కువ నీరు నిలిచింది (${displayedDepthMm} mm) — అదనపు నీటిని వదలండి.`;
      } else if (standingWaterMm <= 0 && rootZonePct < 75) {
        stressState = "water_stress";
        noteEn = "Surface water depleted and root zone drying — plan paddy refill.";
        noteTe = "నీరు ఆరిపోయింది, వేరు ప్రాంతం ఎండుతోంది — తడి పెట్టే సమయం.";
      } else if (standingWaterMm <= 8) {
        stressState = "watch";
        noteEn = "Thin water film remaining — monitor bund depth closely.";
        noteTe = "పొలంలో నీటి మట్టం చాలా తక్కువగా ఉంది — గమనించండి.";
      } else {
        stressState = "optimal";
        noteEn =
          irrigationAppliedMm > 0
            ? `Irrigated +${irrigationAppliedMm} mm (${displayedDepthMm} mm standing depth).`
            : `Standing water maintained at ~${displayedDepthMm} mm.`;
        noteTe =
          irrigationAppliedMm > 0
            ? `+${irrigationAppliedMm} mm నీరు పెట్టబడింది (~${displayedDepthMm} mm మట్టం).`
            : `నీటి మట్టం స్థిరంగా ఉంది (~${displayedDepthMm} mm).`;
      }

      const irrigationGrossLiters = Math.round(((irrigationAppliedMm * 4046.86) / efficiency) * areaAcres);
      cumulativeLiters += irrigationGrossLiters;

      days.push({
        dayIndex: i,
        dayLabel,
        date,
        cropKey: profile.cropKey,
        cropName: lifecycle.displayName,
        rootDepthCm: profile.rootDepthCm,
        kc: baseCalc.kc,
        isPaddy: true,
        et0Mm,
        etcMm,
        rainMm,
        effectiveRainMm,
        irrigationAppliedMm,
        irrigationGrossLiters,
        cumulativeWaterLiters: cumulativeLiters,
        percolationMm: Number(percolationMm.toFixed(1)),
        seepageMm: Number(seepageMm.toFixed(1)),
        overflowMm,
        standingWaterMm: Number(standingWaterMm.toFixed(1)),
        rootZonePct,
        surfaceWetnessPct: standingWaterMm > 0 ? 100 : Math.min(95, Math.max(15, rootZonePct - 8)),
        deepMoisturePct: Math.round(deepMoisturePct),
        availableWaterCapacityMm: effectiveAwc,
        stressThresholdPct,
        cumulativeDeficitMm: Number(cumulativeDeficitMm.toFixed(1)),
        stressState,
        isIrrigating: irrigationAppliedMm > 0,
        noteEn,
        noteTe,
      });
    } else {
      const currentPct = (rootWaterMm / effectiveAwc) * 100;
      const scheduledNow =
        freqDays > 0 ? i >= delay && (i - delay) % freqDays === 0 : i === delay;
      const refillTriggered =
        freqDays === 0 && i > delay && currentPct < stressThresholdPct && effectiveRainMm < 8;

      if (canIrrigate && (scheduledNow || refillTriggered)) {
        const deficitToFieldCap = Math.max(0, effectiveAwc * 0.9 - rootWaterMm);
        const rawDose = Math.max(etcMm * 2.0, Math.min(34, deficitToFieldCap));
        irrigationAppliedMm = Number((rawDose * appliedScale).toFixed(1));
      }

      rootWaterMm = rootWaterMm + effectiveRainMm + irrigationAppliedMm - etcMm;

      if (rootWaterMm > effectiveAwc) {
        percolationMm = Number((rootWaterMm - effectiveAwc).toFixed(1));
        rootWaterMm = effectiveAwc;
        deepMoisturePct = Math.min(96, deepMoisturePct + percolationMm * 0.9);
      } else {
        percolationMm = Number((hydraulics.percolationMmDay * 0.25 * (currentPct / 100)).toFixed(1));
        rootWaterMm = Math.max(0, rootWaterMm - percolationMm * 0.4);
        deepMoisturePct = Math.max(22, deepMoisturePct - 0.5);
      }

      const rootZonePct = Math.round((rootWaterMm / effectiveAwc) * 100);
      const surfaceWetnessPct = Math.round(
        Math.min(
          100,
          Math.max(8, rootZonePct + (effectiveRainMm + irrigationAppliedMm > 4 ? 14 : -10))
        )
      );

      if (rootZonePct < stressThresholdPct) {
        cumulativeDeficitMm += Math.max(0, etcMm - effectiveRainMm - irrigationAppliedMm);
      }

      if (rootZonePct >= 95 && rainMm >= 18) {
        stressState = "waterlogged";
        noteEn = "Heavy rain saturated root zone — ensure furrow drainage stays clear.";
        noteTe = "భారీ వర్షం వల్ల నేల పూర్తిగా తడిసింది — కాలువలలో నీరు పోయేలా చూడండి.";
      } else if (rootZonePct < stressThresholdPct) {
        stressState = "water_stress";
        noteEn = `${lifecycle.displayName} moisture (~${rootZonePct}%) dipped below FAO-56 threshold (${stressThresholdPct}%).`;
        noteTe = `${lifecycle.displayNameTe} తేమ (~${rootZonePct}%) పరిమితి (${stressThresholdPct}%) కంటే తగ్గింది.`;
      } else if (rootZonePct < watchThresholdPct) {
        stressState = "watch";
        noteEn = `${lifecycle.displayName} root reserve thinning (~${rootZonePct}% of ${effectiveAwc} mm capacity).`;
        noteTe = `${lifecycle.displayNameTe} వేరు తేమ తగ్గుతోంది (~${rootZonePct}%).`;
      } else {
        stressState = "optimal";
        noteEn =
          irrigationAppliedMm > 0
            ? `${lifecycle.displayName} irrigated (+${irrigationAppliedMm} mm → ~${rootZonePct}%).`
            : `${lifecycle.displayName} balanced moisture (~${rootZonePct}%, Kc ${baseCalc.kc}).`;
        noteTe =
          irrigationAppliedMm > 0
            ? `${lifecycle.displayNameTe} తడి పెట్టబడింది (+${irrigationAppliedMm} mm → ~${rootZonePct}%).`
            : `${lifecycle.displayNameTe} సమతుల్య తేమ (~${rootZonePct}%, Kc ${baseCalc.kc}).`;
      }

      const irrigationGrossLiters = Math.round(((irrigationAppliedMm * 4046.86) / efficiency) * areaAcres);
      cumulativeLiters += irrigationGrossLiters;

      days.push({
        dayIndex: i,
        dayLabel,
        date,
        cropKey: profile.cropKey,
        cropName: lifecycle.displayName,
        rootDepthCm: profile.rootDepthCm,
        kc: baseCalc.kc,
        isPaddy: false,
        et0Mm,
        etcMm,
        rainMm,
        effectiveRainMm,
        irrigationAppliedMm,
        irrigationGrossLiters,
        cumulativeWaterLiters: cumulativeLiters,
        percolationMm,
        seepageMm: 0,
        overflowMm: 0,
        standingWaterMm: 0,
        rootZonePct,
        surfaceWetnessPct,
        deepMoisturePct: Math.round(deepMoisturePct),
        availableWaterCapacityMm: effectiveAwc,
        stressThresholdPct,
        cumulativeDeficitMm: Number(cumulativeDeficitMm.toFixed(1)),
        stressState,
        isIrrigating: irrigationAppliedMm > 0,
        noteEn,
        noteTe,
      });
    }
  }

  return days;
}

export function buildScenarioTimeline(params: TimelineParams): TimelineComparisonResult {
  const baseCropName = params.cropOverride || params.farm.primaryCrop || "Cotton";
  const altCropName = params.altCropOverride || baseCropName;
  const stage: GrowthStage = params.stageOverride || params.farm.growthStage || "Vegetative";
  const soilType = params.soilTypeOverride || params.farm.soilType;

  const baselineProfile = resolveCropSimProfile(baseCropName);
  const alternativeProfile = resolveCropSimProfile(altCropName);
  const hydraulics = getSoilHydraulics(soilType);
  const efficiency = getIrrigationEfficiency(params.farm.primaryIrrigation);

  const baseline = simulateSingleBranch(params, "baseline");
  const alternative = simulateSingleBranch(params, "alternative");

  const baseEnd = baseline[baseline.length - 1];
  const altEnd = alternative[alternative.length - 1];
  const waterSavedLiters = (baseEnd?.cumulativeWaterLiters ?? 0) - (altEnd?.cumulativeWaterLiters ?? 0);
  const peakDeficitDiffMm = Number(
    ((altEnd?.cumulativeDeficitMm ?? 0) - (baseEnd?.cumulativeDeficitMm ?? 0)).toFixed(1)
  );
  const minStandingBase = Math.min(...baseline.map((d) => d.standingWaterMm));
  const minStandingAlt = Math.min(...alternative.map((d) => d.standingWaterMm));

  return {
    isPaddy: baselineProfile.isPaddy || alternativeProfile.isPaddy,
    baselineProfile,
    alternativeProfile,
    horizonDays: params.horizonDays,
    cropName: alternativeProfile.displayName,
    growthStage: stage,
    soilType: hydraulics.label,
    areaAcres: Math.max(params.farm.totalAreaAcres, 1),
    weatherSource:
      params.weather && !params.weather.isIllustrative
        ? "open_meteo_live"
        : "illustrative_fallback",
    availableWaterCapacityMm: altEnd?.availableWaterCapacityMm ?? 90,
    percolationRateMmDay: hydraulics.percolationMmDay,
    seepageRateMmDay: hydraulics.seepageMmDay,
    irrigationEfficiency: efficiency,
    baseline,
    alternative,
    waterSavedLiters,
    peakDeficitDiffMm,
    minStandingWaterDiffMm: Number((minStandingAlt - minStandingBase).toFixed(1)),
    assumptions: [
      `Scenario A (${baselineProfile.displayName}): ${baselineProfile.sourceNote}.`,
      ...(alternativeProfile.cropKey !== baselineProfile.cropKey
        ? [`Scenario B (${alternativeProfile.displayName}): ${alternativeProfile.sourceNote}.`]
        : []),
      `Soil water holding: ${hydraulics.tawMmPerMeter} mm/m (${hydraulics.label}) · Irrigation efficiency ${Math.round(efficiency * 100)}%.`,
    ],
    limitations: [
      "Simplified daily water-balance bucket — does not model multi-layer soil texture sensors or pest/disease spread.",
      "Starting soil moisture / standing water depth is a farmer-entered assumption, not a live probe reading.",
      "Short 7-day irrigation shifts illustrate moisture response, not guaranteed final yield changes.",
    ],
  };
}
