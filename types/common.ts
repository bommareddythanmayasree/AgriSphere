/**
 * Mandatory provenance classification for EVERY datum surfaced inside AgriSphere.
 * Prevents presenting sample, simulated, or estimated outputs as verified facts.
 */
export type DataOrigin =
  | "farmer_entered"
  | "verified_external"
  | "sample"
  | "model_prediction"
  | "simulated"
  | "demo_ai"
  | "reference";

export type Season = "Kharif" | "Rabi" | "Zaid" | "Wet" | "Dry" | "Spring" | "Summer" | "Autumn";

export type CropCondition = "Healthy" | "Watch" | "Stress" | "Dormant";

export type GrowthStage =
  | "Land Prep"
  | "Sowing"
  | "Germination"
  | "Vegetative"
  | "Flowering"
  | "Grain Filling"
  | "Maturity"
  | "Harvest";

export interface GeoPoint {
  lng: number;
  lat: number;
}

export interface ProvenanceMeta {
  origin: DataOrigin;
  source: string;
  timestamp: string;
  note?: string;
}

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

export interface ApiMeta {
  origin: DataOrigin;
  disclaimer?: string;
  lastUpdated: string;
}
