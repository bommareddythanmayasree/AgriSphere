import { ProvenanceMeta } from "./common";

export interface SoilTestRecord {
  id: string;
  farmId: string;
  sampleDate: string; // ISO date
  labName?: string;
  ph: number | null;
  ecDsM?: number | null;
  organicCarbonPct: number | null;
  nitrogenKgHa: number | null;
  phosphorusKgHa: number | null;
  potassiumKgHa: number | null;
  texture?: string;
  notes?: string;
  provenance: ProvenanceMeta;
}

export interface SoilGridsSnapshot {
  lat: number;
  lng: number;
  ph: number | null;
  clayPct: number | null;
  sandPct: number | null;
  siltPct: number | null;
  socGKg: number | null; // soil organic carbon g/kg
  nitrogenGKg: number | null;
  provenance: ProvenanceMeta;
}

export interface StorageBatch {
  id: string;
  farmId: string;
  cropName: string;
  quantityQuintals: number;
  harvestDate: string;
  moisturePct: number;
  storageType: "Jute Bags" | "Hermetic Bags" | "Metal Bin" | "Cold Storage" | "Open Shed";
  targetMaxMoisturePct: number;
  notes?: string;
}
