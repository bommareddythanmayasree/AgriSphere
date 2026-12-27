export type SimulationType =
  | "irrigation"
  | "crop"
  | "fertilizer"
  | "weather"
  | "sowing"
  | "finance";

export interface SimulationMetric {
  label: string;
  labelTe: string;
  baseline: string;
  simulated: string;
  delta?: string;
  tone?: "good" | "caution" | "neutral";
}

export interface SimulationOutcome {
  id: string;
  type: SimulationType;
  title: string;
  titleTe: string;
  farmId: string;
  farmName: string;
  summary: string;
  summaryTe: string;
  metrics: SimulationMetric[];
  consequences: string[];
  consequencesTe: string[];
  assumptions: string[];
  missingData: string[];
  confidenceNote: string;
  inputsUsed: Record<string, string | number>;
  createdAt: string;
}

export interface SimulatorHandoff {
  recommendationId: string;
  recommendationCreatedAt: string;
  farmId: string | null;
  farmName: string;
  location: string;
  areaAcres: number | null;
  season?: string;
  waterSource?: string;
  irrigationMethod?: string;
  selectedCrop: {
    crop: string;
    scorePct: number;
    reasons: string[];
  };
  allRecommendations: {
    crop: string;
    scorePct: number;
    reasons: string[];
  }[];
  soil: {
    type?: string;
    ph: number | null;
    ecDsM: number | null;
    organicCarbonPct: number | null;
    nitrogenKgHa: number | null;
    phosphorusKgHa: number | null;
    potassiumKgHa: number | null;
    moisturePct: number | null;
    source: string;
  };
  weather: {
    temperatureC: number | null;
    humidityPct: number | null;
    rainfallMm: number | null;
    et0Mm: number | null;
    isIllustrative?: boolean;
  };
  feasibilityWarnings: string[];
  missingFields: string[];
  methodology: string;
}

export interface LastSimulationSummary {
  farmId: string | null;
  farmName: string;
  scenarioType: SimulationType;
  baselineCrop: string;
  alternativeCrop: string;
  baselineIsPaddy: boolean;
  alternativeIsPaddy: boolean;
  horizonDays: number;
  baselineWaterLiters: number;
  alternativeWaterLiters: number;
  waterSavedLiters: number;
  peakDeficitDiffMm: number;
  baselineRootDepthCm: number;
  alternativeRootDepthCm: number;
  baselineKc: number;
  alternativeKc: number;
  summary: string;
  assumptions: string[];
  limitations: string[];
  recommendationId?: string;
  updatedAt: string;
}
