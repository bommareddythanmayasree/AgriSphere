import { calculateIrrigationNeed, getCropLifecycle } from "@/lib/agronomy/engine";
import { GrowthStage, IrrigationType, WeatherSnapshot } from "@/types";

export type WarningCategory =
  | "heat_stress"
  | "heavy_rainfall"
  | "dry_spell"
  | "water_stress"
  | "stage_vulnerability"
  | "disease_conducive_weather";

export interface EarlyWarning {
  id: string;
  category: WarningCategory;
  severity: "info" | "watch" | "high";
  titleEn: string;
  titleTe: string;
  evidence: string;
  source: string;
  timestamp: string;
  uncertainty: string;
  actionEn: string;
  actionTe: string;
}

export function generateEarlyWarnings(params: {
  weather: WeatherSnapshot;
  cropName?: string;
  growthStage?: GrowthStage;
  areaAcres?: number;
  irrigationMethod?: IrrigationType;
}): EarlyWarning[] {
  const { weather, cropName, growthStage, areaAcres = 1, irrigationMethod = "Drip" } = params;
  const warnings: EarlyWarning[] = [];
  const sourceLabel = weather.isIllustrative
    ? "Sample fallback weather (NOT live)"
    : weather.provenance?.source ?? "Open-Meteo Global Weather API";
  const ts = weather.provenance?.timestamp ?? new Date().toISOString();
  const days = weather.forecast7Day ?? [];
  const lifecycle = getCropLifecycle(cropName);
  const sensitiveStage = growthStage === "Flowering" || growthStage === "Grain Filling";

  // 1. Heat Stress
  const heatCeiling = cropName?.toLowerCase().includes("wheat") ? 32 : 36;
  const peakDay = days.reduce(
    (best, d) => (d.tempMaxC > (best?.tempMaxC ?? -999) ? d : best),
    days[0]
  );
  if (peakDay && peakDay.tempMaxC >= heatCeiling) {
    warnings.push({
      id: "ew_heat",
      category: "heat_stress",
      severity: sensitiveStage || peakDay.tempMaxC >= heatCeiling + 4 ? "high" : "watch",
      titleEn: `Heat stress watch (${peakDay.tempMaxC}°C on ${peakDay.dayLabel})`,
      titleTe: `అధిక వేడి హెచ్చరిక (${peakDay.tempMaxC}°C - ${peakDay.dayLabel})`,
      evidence: `Forecast high ${peakDay.tempMaxC}°C reaches or exceeds ${lifecycle.displayName} comfort threshold (${heatCeiling}°C).`,
      source: sourceLabel,
      timestamp: ts,
      uncertainty: "Regional forecast grid; actual canopy microclimate may vary by wind and shade.",
      actionEn: "Schedule watering early morning and check leaves for afternoon drooping.",
      actionTe: "ఉదయం వేళల్లో నీరు పెట్టండి మరియు మధ్యాహ్నం ఆకులు వాడిపోతున్నాయో గమనించండి.",
    });
  }

  // 2. Heavy Rainfall / Waterlogging
  const rain48 = days.slice(0, 2).reduce((s, d) => s + d.rainMm, 0);
  const peakRainDay = days.reduce(
    (best, d) => (d.rainMm > (best?.rainMm ?? -1) ? d : best),
    days[0]
  );
  if (rain48 >= 15 || (peakRainDay && peakRainDay.rainMm >= 20)) {
    warnings.push({
      id: "ew_rain",
      category: "heavy_rainfall",
      severity: rain48 >= 35 || (peakRainDay && peakRainDay.rainMm >= 35) ? "high" : "watch",
      titleEn: `Heavy rain / waterlogging risk (${rain48.toFixed(1)} mm in 48h)`,
      titleTe: `భారీ వర్షం ప్రమాదం (${rain48.toFixed(1)} mm / 48 గం)`,
      evidence: `48h forecast precipitation sum: ${rain48.toFixed(1)} mm (peak day: ${peakRainDay?.dayLabel} ${peakRainDay?.rainMm} mm, ${peakRainDay?.rainProbPct}% prob).`,
      source: sourceLabel,
      timestamp: ts,
      uncertainty: "Convective rainfall totals can differ locally across adjacent villages.",
      actionEn: "Pause irrigation and foliar sprays; keep drainage channels clear.",
      actionTe: "నీరు పెట్టడం మరియు పిచికారీ ఆపి, కాలువలను శుభ్రం చేయండి.",
    });
  }

  // 3. Dry Spell
  const dryDays = days.filter((d) => d.rainMm < 1).length;
  if (days.length >= 5 && dryDays === days.length) {
    warnings.push({
      id: "ew_dry",
      category: "dry_spell",
      severity: irrigationMethod === "Rainfed" ? "watch" : "info",
      titleEn: `Dry spell forecast (${dryDays} consecutive low-rain days)`,
      titleTe: `వర్షం లేని పొడి రోజులు (${dryDays} రోజులు)`,
      evidence: `All ${dryDays} forecast days show < 1 mm daily precipitation.`,
      source: sourceLabel,
      timestamp: ts,
      uncertainty: "7-day outlook only; does not measure underground soil water reserve.",
      actionEn:
        irrigationMethod === "Rainfed"
          ? "Check soil wetness closely and conserve residual moisture with mulching where feasible."
          : "Plan water scheduling around peak crop-stage demand rather than waiting for visible wilting.",
      actionTe: "నేల తేమను తరచుగా పరిశీలించి అవసరానికి తగినట్లు నీటి ప్రణాళిక చేసుకోండి.",
    });
  }

  // 4. Water Stress (FAO-56)
  if (weather.evapotranspirationMm > 0) {
    const irr = calculateIrrigationNeed({
      cropName,
      stage: growthStage,
      areaAcres,
      et0MmPerDay: weather.evapotranspirationMm,
      forecastRainMmNext48h: rain48,
      irrigationMethod,
    });
    if (irr.recommendation === "water_now" || irr.netIrrigationMmDay >= 3.8) {
      warnings.push({
        id: "ew_water",
        category: "water_stress",
        severity: sensitiveStage ? "high" : "watch",
        titleEn: `Elevated water demand (~${irr.etcMmDay} mm/day ETc)`,
        titleTe: `అధిక నీటి అవసరం (~${irr.etcMmDay} mm/రోజు)`,
        evidence: `FAO-56 estimate: ET₀ ${weather.evapotranspirationMm} × Kc ${irr.kc} (${growthStage ?? "active"}) minus ${irr.effectiveRainMmDay} mm effective rain = ${irr.netIrrigationMmDay} mm/day net.`,
        source: `${sourceLabel} + FAO-56 single-crop calculation`,
        timestamp: ts,
        uncertainty: "Does not account for soil texture holding capacity or live soil moisture sensors.",
        actionEn: "Touch root-zone soil before starting the pump; prioritize morning watering.",
        actionTe: "పంపు ఆన్ చేసే ముందు వేర్ల దగ్గర మట్టిని తాకి తేమను చూడండి.",
      });
    }
  }

  // 5. Crop-Stage Vulnerability
  if (sensitiveStage) {
    warnings.push({
      id: "ew_stage",
      category: "stage_vulnerability",
      severity: "info",
      titleEn: `Sensitive growth stage active (${growthStage})`,
      titleTe: `సున్నితమైన దశ (${growthStage})`,
      evidence: `Farmer record shows ${lifecycle.displayName} is currently in ${growthStage}, where water or heat shocks affect yield most.`,
      source: "Farmer crop record + agronomic stage reference",
      timestamp: ts,
      uncertainty: "Based on farmer-recorded stage; confirm visually in the field.",
      actionEn: "Walk the field 2–3 times this week to check blossoms, pods/panicles, and pests.",
      actionTe: "ఈ వారం 2–3 సార్లు పొలాన్ని పరిశీలించి పూత మరియు కాయలను గమనించండి.",
    });
  }

  // 6. Disease-Conducive Weather (NEVER claims a confirmed outbreak!)
  const humidDays = days.filter(
    (d) => d.humidityPct >= 75 && d.tempMaxC >= 18 && d.tempMaxC <= 32
  );
  if (humidDays.length >= 2) {
    warnings.push({
      id: "ew_disease_weather",
      category: "disease_conducive_weather",
      severity: "watch",
      titleEn: `Humid weather favorable for leaf fungus (${humidDays.length} days ≥75% RH)`,
      titleTe: `తేమ ఎక్కువ — ఆకు మచ్చల వాతావరణం (${humidDays.length} రోజులు)`,
      evidence: `${humidDays.map((d) => `${d.dayLabel} (${d.humidityPct}% RH)`).join(", ")} with warm temps (18–32°C). This is conducive weather ONLY — NOT a confirmed outbreak.`,
      source: sourceLabel,
      timestamp: ts,
      uncertainty: "Weather alone cannot confirm disease presence. Physical leaf inspection is required.",
      actionEn: "Inspect lower leaves for spots or white powder; avoid late-evening overhead watering.",
      actionTe: "కింది ఆకులపై మచ్చలు లేదా పొడి ఉన్నాయో చూడండి. సాయంత్రం నీరు చల్లకండి.",
    });
  }

  return warnings;
}
