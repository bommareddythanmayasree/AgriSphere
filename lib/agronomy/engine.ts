import { GrowthStage, SoilTestRecord } from "@/types";

export interface CropLifecycleSpec {
  cropKey: string;
  displayName: string;
  displayNameTe: string;
  stages: { stage: GrowthStage; labelEn: string; labelTe: string; daysTypical: number; kc: number }[];
  safeStorageMoisturePct: number;
  idealPhRange: [number, number];
  typicalYieldPerAcreQ: [number, number];
}

export const CROP_LIFECYCLES: Record<string, CropLifecycleSpec> = {
  cotton: {
    cropKey: "cotton",
    displayName: "Cotton",
    displayNameTe: "పత్తి",
    stages: [
      { stage: "Land Prep", labelEn: "Land Prep", labelTe: "దుక్కి", daysTypical: 10, kc: 0.35 },
      { stage: "Sowing", labelEn: "Sowing", labelTe: "విత్తడం", daysTypical: 12, kc: 0.45 },
      { stage: "Germination", labelEn: "Sprouting", labelTe: "మొలక", daysTypical: 18, kc: 0.55 },
      { stage: "Vegetative", labelEn: "Leaf & Stem", labelTe: "పెరుగుదల", daysTypical: 40, kc: 0.85 },
      { stage: "Flowering", labelEn: "Square & Bloom", labelTe: "పూత", daysTypical: 35, kc: 1.15 },
      { stage: "Grain Filling", labelEn: "Boll Opening", labelTe: "కాయ విచ్చుట", daysTypical: 35, kc: 0.9 },
      { stage: "Harvest", labelEn: "Picking", labelTe: "తీత", daysTypical: 20, kc: 0.55 },
    ],
    safeStorageMoisturePct: 10,
    idealPhRange: [6.0, 8.0],
    typicalYieldPerAcreQ: [7, 12],
  },
  wheat: {
    cropKey: "wheat",
    displayName: "Wheat",
    displayNameTe: "గోధుమలు",
    stages: [
      { stage: "Land Prep", labelEn: "Land Prep", labelTe: "దుక్కి", daysTypical: 8, kc: 0.3 },
      { stage: "Sowing", labelEn: "Sowing", labelTe: "విత్తడం", daysTypical: 10, kc: 0.4 },
      { stage: "Germination", labelEn: "Crown Root", labelTe: "మొలక", daysTypical: 18, kc: 0.6 },
      { stage: "Vegetative", labelEn: "Tillering", labelTe: "పిలకలు", daysTypical: 35, kc: 0.9 },
      { stage: "Flowering", labelEn: "Heading", labelTe: "కంకి", daysTypical: 22, kc: 1.15 },
      { stage: "Grain Filling", labelEn: "Milk & Dough", labelTe: "గింజ ఏర్పడటం", daysTypical: 25, kc: 0.95 },
      { stage: "Harvest", labelEn: "Harvest", labelTe: "కోత", daysTypical: 12, kc: 0.35 },
    ],
    safeStorageMoisturePct: 12,
    idealPhRange: [6.0, 7.5],
    typicalYieldPerAcreQ: [15, 22],
  },
  rice: {
    cropKey: "rice",
    displayName: "Rice (Paddy)",
    displayNameTe: "వరి",
    stages: [
      { stage: "Land Prep", labelEn: "Puddling", labelTe: "దమ్ము", daysTypical: 10, kc: 1.0 },
      { stage: "Sowing", labelEn: "Transplant", labelTe: "నాటు", daysTypical: 15, kc: 1.05 },
      { stage: "Germination", labelEn: "Rooting", labelTe: "వేర్లు", daysTypical: 15, kc: 1.1 },
      { stage: "Vegetative", labelEn: "Tillering", labelTe: "పిలకలు", daysTypical: 35, kc: 1.15 },
      { stage: "Flowering", labelEn: "Panicle", labelTe: "పొట్ట / పూత", daysTypical: 25, kc: 1.2 },
      { stage: "Grain Filling", labelEn: "Grain Fill", labelTe: "పాలు / గింజ", daysTypical: 25, kc: 1.05 },
      { stage: "Harvest", labelEn: "Harvest", labelTe: "కోత", daysTypical: 12, kc: 0.6 },
    ],
    safeStorageMoisturePct: 14,
    idealPhRange: [5.5, 6.8],
    typicalYieldPerAcreQ: [18, 26],
  },
  onion: {
    cropKey: "onion",
    displayName: "Onion",
    displayNameTe: "ఉల్లిపాయలు",
    stages: [
      { stage: "Land Prep", labelEn: "Bed Prep", labelTe: "మడులు", daysTypical: 8, kc: 0.45 },
      { stage: "Sowing", labelEn: "Nursery / Set", labelTe: "నారు", daysTypical: 15, kc: 0.5 },
      { stage: "Germination", labelEn: "Establish", labelTe: "నాటు", daysTypical: 15, kc: 0.65 },
      { stage: "Vegetative", labelEn: "Leaf Growth", labelTe: "ఆకు పెరుగుదల", daysTypical: 35, kc: 0.9 },
      { stage: "Flowering", labelEn: "Bulb Start", labelTe: "గడ్డ ఆరంభం", daysTypical: 25, kc: 1.05 },
      { stage: "Grain Filling", labelEn: "Bulb Sizing", labelTe: "గడ్డ పెరుగుదల", daysTypical: 25, kc: 0.85 },
      { stage: "Harvest", labelEn: "Curing", labelTe: "కోత / ఆరబెట్టడం", daysTypical: 12, kc: 0.45 },
    ],
    safeStorageMoisturePct: 12,
    idealPhRange: [6.0, 7.2],
    typicalYieldPerAcreQ: [75, 115],
  },
  maize: {
    cropKey: "maize",
    displayName: "Maize",
    displayNameTe: "మొక్కజొన్న",
    stages: [
      { stage: "Land Prep", labelEn: "Land Prep", labelTe: "దుక్కి", daysTypical: 7, kc: 0.3 },
      { stage: "Sowing", labelEn: "Sowing", labelTe: "విత్తడం", daysTypical: 8, kc: 0.4 },
      { stage: "Germination", labelEn: "Emergence", labelTe: "మొలక", daysTypical: 12, kc: 0.55 },
      { stage: "Vegetative", labelEn: "Knee-High", labelTe: "పెరుగుదల", daysTypical: 32, kc: 0.95 },
      { stage: "Flowering", labelEn: "Tasseling", labelTe: "పూత", daysTypical: 18, kc: 1.2 },
      { stage: "Grain Filling", labelEn: "Cob Fill", labelTe: "కంకి గింజ", daysTypical: 25, kc: 0.95 },
      { stage: "Harvest", labelEn: "Harvest", labelTe: "కోత", daysTypical: 10, kc: 0.45 },
    ],
    safeStorageMoisturePct: 13,
    idealPhRange: [5.8, 7.2],
    typicalYieldPerAcreQ: [18, 25],
  },
  groundnut: {
    cropKey: "groundnut",
    displayName: "Groundnut",
    displayNameTe: "వేరుశనగ",
    stages: [
      { stage: "Land Prep", labelEn: "Land Prep", labelTe: "దుక్కి", daysTypical: 8, kc: 0.4 },
      { stage: "Sowing", labelEn: "Sowing", labelTe: "విత్తడం", daysTypical: 10, kc: 0.45 },
      { stage: "Germination", labelEn: "Sprouting", labelTe: "మొలక", daysTypical: 12, kc: 0.55 },
      { stage: "Vegetative", labelEn: "Branching", labelTe: "కొమ్మలు", daysTypical: 28, kc: 0.78 },
      { stage: "Flowering", labelEn: "Bloom & Pegging", labelTe: "పూత / ఊడలు", daysTypical: 28, kc: 1.05 },
      { stage: "Grain Filling", labelEn: "Pod Filling", labelTe: "కాయ ఏర్పడటం", daysTypical: 26, kc: 0.9 },
      { stage: "Harvest", labelEn: "Digging", labelTe: "తవ్వకం / కోత", daysTypical: 12, kc: 0.6 },
    ],
    safeStorageMoisturePct: 9,
    idealPhRange: [6.0, 7.0],
    typicalYieldPerAcreQ: [7, 12],
  },
  soybean: {
    cropKey: "soybean",
    displayName: "Soybean",
    displayNameTe: "సోయాబీన్",
    stages: [
      { stage: "Land Prep", labelEn: "Land Prep", labelTe: "దుక్కి", daysTypical: 7, kc: 0.35 },
      { stage: "Sowing", labelEn: "Sowing", labelTe: "విత్తడం", daysTypical: 8, kc: 0.4 },
      { stage: "Germination", labelEn: "Sprouting", labelTe: "మొలక", daysTypical: 12, kc: 0.5 },
      { stage: "Vegetative", labelEn: "Canopy", labelTe: "ఆకు పెరుగుదల", daysTypical: 28, kc: 0.85 },
      { stage: "Flowering", labelEn: "Bloom", labelTe: "పూత", daysTypical: 20, kc: 1.1 },
      { stage: "Grain Filling", labelEn: "Pod Fill", labelTe: "కాయ ఏర్పడటం", daysTypical: 25, kc: 0.9 },
      { stage: "Harvest", labelEn: "Harvest", labelTe: "కోత", daysTypical: 10, kc: 0.4 },
    ],
    safeStorageMoisturePct: 11,
    idealPhRange: [6.0, 7.0],
    typicalYieldPerAcreQ: [8, 13],
  },
};

export function getCropLifecycle(cropName?: string): CropLifecycleSpec {
  const key = (cropName ?? "").toLowerCase();
  if (key.includes("wheat")) return CROP_LIFECYCLES.wheat;
  if (key.includes("rice") || key.includes("paddy")) return CROP_LIFECYCLES.rice;
  if (key.includes("onion")) return CROP_LIFECYCLES.onion;
  if (key.includes("maize") || key.includes("corn")) return CROP_LIFECYCLES.maize;
  if (key.includes("groundnut") || key.includes("peanut")) return CROP_LIFECYCLES.groundnut;
  if (key.includes("soy")) return CROP_LIFECYCLES.soybean;
  return CROP_LIFECYCLES.cotton;
}

export function getCropKc(cropName: string | undefined, stage: GrowthStage | undefined): number {
  const spec = getCropLifecycle(cropName);
  const found = spec.stages.find((s) => s.stage === stage);
  return found?.kc ?? 0.85;
}

/**
 * FAO-56 inspired single-crop daily irrigation calculation.
 * 1 mm across 1 acre = 4,046.86 litres.
 */
export function calculateIrrigationNeed(params: {
  cropName?: string;
  stage?: GrowthStage;
  areaAcres: number;
  et0MmPerDay: number;
  forecastRainMmNext48h: number;
  irrigationMethod: "Drip" | "Sprinkler" | "Canal Flood" | "Borewell" | "Rainfed";
}): {
  kc: number;
  etcMmDay: number;
  effectiveRainMmDay: number;
  netIrrigationMmDay: number;
  grossLitersPerDay: number;
  recommendation: "skip_rain" | "light_water" | "water_now" | "rainfed_monitor";
} {
  const kc = getCropKc(params.cropName, params.stage);
  const etcMmDay = Number((params.et0MmPerDay * kc).toFixed(2));
  const effectiveRainMmDay = Number(((params.forecastRainMmNext48h * 0.7) / 2).toFixed(2));
  const netIrrigationMmDay = Math.max(0, Number((etcMmDay - effectiveRainMmDay).toFixed(2)));

  const efficiency =
    params.irrigationMethod === "Drip"
      ? 0.9
      : params.irrigationMethod === "Sprinkler"
      ? 0.75
      : 0.55;

  const grossLitersPerDay =
    params.irrigationMethod === "Rainfed" || params.areaAcres <= 0
      ? 0
      : Math.round(((netIrrigationMmDay * 4046.86) / efficiency) * params.areaAcres);

  let recommendation: "skip_rain" | "light_water" | "water_now" | "rainfed_monitor" = "light_water";
  if (params.irrigationMethod === "Rainfed") recommendation = "rainfed_monitor";
  else if (params.forecastRainMmNext48h >= 8 || netIrrigationMmDay <= 0.6) recommendation = "skip_rain";
  else if (netIrrigationMmDay >= 4.0) recommendation = "water_now";

  return {
    kc,
    etcMmDay,
    effectiveRainMmDay,
    netIrrigationMmDay,
    grossLitersPerDay,
    recommendation,
  };
}

export function interpretSoilTest(
  record: SoilTestRecord | null,
  cropName?: string
): {
  phStatus: "acidic" | "optimal" | "alkaline" | "missing";
  ocStatus: "low" | "medium" | "good" | "missing";
  nStatus: "low" | "medium" | "high" | "missing";
  summaryEn: string;
  summaryTe: string;
} {
  if (!record) {
    return {
      phStatus: "missing",
      ocStatus: "missing",
      nStatus: "missing",
      summaryEn: "No soil test recorded yet. Add a Soil Health Card or lookup global SoilGrids baseline.",
      summaryTe: "ఇంకా మట్టి పరీక్ష వివరాలు లేవు. మీ కార్డ్ వివరాలు నమోదు చేయండి లేదా SoilGrids ఆధారాన్ని చూడండి.",
    };
  }

  const [minPh, maxPh] = getCropLifecycle(cropName).idealPhRange;
  const phStatus =
    record.ph === null
      ? "missing"
      : record.ph < minPh
      ? "acidic"
      : record.ph > maxPh
      ? "alkaline"
      : "optimal";

  const ocStatus =
    record.organicCarbonPct === null
      ? "missing"
      : record.organicCarbonPct < 0.5
      ? "low"
      : record.organicCarbonPct < 0.75
      ? "medium"
      : "good";

  const nStatus =
    record.nitrogenKgHa === null
      ? "missing"
      : record.nitrogenKgHa < 240
      ? "low"
      : record.nitrogenKgHa < 480
      ? "medium"
      : "high";

  return {
    phStatus,
    ocStatus,
    nStatus,
    summaryEn:
      phStatus === "optimal"
        ? `Soil pH (${record.ph}) fits ${cropName ?? "your crop"} well. Organic carbon is ${ocStatus}.`
        : phStatus === "missing"
        ? "Partial soil record saved. Confirm pH and NPK with a certified lab."
        : `Soil pH (${record.ph}) is slightly ${phStatus} for ${cropName ?? "this crop"} (ideal ${minPh}–${maxPh}). Consult your local extension officer before soil amendments.`,
    summaryTe:
      phStatus === "optimal"
        ? `మట్టి pH (${record.ph}) మీ పంటకు అనుకూలంగా ఉంది.`
        : phStatus === "missing"
        ? "కొంత మట్టి సమాచారం నమోదైంది. ల్యాబ్ పరీక్ష ద్వారా పూర్తి వివరాలు తెలుసుకోండి."
        : `మట్టి pH (${record.ph}) కొద్దిగా ${phStatus === "acidic" ? "ఆమ్లంగా" : "క్షారంగా"} ఉంది. మార్పులు చేసే ముందు వ్యవసాయ అధికారిని సంప్రదించండి.`,
  };
}
