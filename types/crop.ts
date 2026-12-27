import { Season } from "./common";
import { SoilType } from "./farm";

export interface CropProfile {
  id: string;
  name: string;
  localName: string;
  season: Season;
  suitableSoils: SoilType[];
  durationDays: number;
  waterRequirementMm: number;
  optimalTempRangeC: [number, number];
  expectedYieldQPerAcre: [number, number];
  seedRateKgPerAcre: string;
  mspInrPerQuintal: number | null;
  sowingWindow: string;
  harvestWindow: string;
  npkRatioKgPerAcre: { n: number; p: number; k: number };
  majorStates: string[];
  notes: string;
}

export interface CalendarMilestone {
  weekStart: number;
  weekEnd: number;
  stage: string;
  task: string;
  priority: "Standard" | "Critical";
}

export interface FertilizerPlanStep {
  stage: string;
  timingDaysAfterSowing: string;
  inputName: string;
  dosagePerAcre: string;
  method: string;
  caution: string;
}

export interface HealthObservationRecord {
  id: string;
  farmId: string;
  cropName: string;
  fileName: string;
  uploadedAt: string;
  symptomsSelected: string[];
  notes: string;
}

export interface CropRecommendationRecord {
  id: string;
  farmId: string | null;
  farmName: string;
  location: string;
  season?: string;
  previousCrop?: string;
  waterSource?: string;
  areaAcres?: number;
  soilSource: string;
  inputs: {
    N: number | null;
    P: number | null;
    K: number | null;
    ph: number | null;
    temperature: number | null;
    humidity: number | null;
    rainfall: number | null;
  };
  recommendations: {
    crop: string;
    scorePct: number;
    reasons: string[];
  }[];
  feasibilityWarnings: string[];
  missingFields: string[];
  model?: string;
  methodology: string;
  offlineMetrics?: {
    cv5FoldAccuracy?: number;
    testTop1?: number;
    testTop3?: number;
    testMacroF1?: number;
  };
  createdAt: string;
}
