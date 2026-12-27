import { CropCondition, GeoPoint, GrowthStage, Season } from "./common";

export type SoilType =
  | "Alluvial"
  | "Black Cotton (Regur)"
  | "Red Loamy"
  | "Sandy Loam"
  | "Clay Loam"
  | "Laterite";

export type IrrigationType =
  | "Drip"
  | "Sprinkler"
  | "Canal Flood"
  | "Borewell"
  | "Rainfed";

export type BoundarySource = "drawn" | "manual_area" | "sample" | "none";

export interface FieldPlot {
  id: string;
  name: string;
  areaAcres: number;
  cropName: string;
  variety: string;
  season: Season;
  sowingDate: string;
  expectedHarvestDate: string;
  growthStage: GrowthStage;
  stageProgress: number;
  condition: CropCondition;
  soilMoisturePct: number;
  irrigationType: IrrigationType;
  boundary: GeoPoint[];
  notes?: string;
}

export interface FarmActivity {
  id: string;
  farmId: string;
  fieldName?: string;
  title: string;
  category:
    | "Irrigation"
    | "Fertilization"
    | "Pest Control"
    | "Sowing"
    | "Harvest"
    | "Soil Test"
    | "Inspection";
  dueDate: string;
  status: "Scheduled" | "Completed" | "Overdue";
  priority: "Low" | "Medium" | "High";
  notes?: string;
}

export interface FarmHistoryEvent {
  id: string;
  date: string;
  season: Season;
  year: number;
  title: string;
  description: string;
  type: "Harvest" | "Input" | "Soil" | "Boundary" | "Note";
}

export interface Farm {
  id: string;
  name: string;
  countryCode?: string;
  village: string;
  district: string;
  state: string;
  totalAreaAcres: number;
  soilType: SoilType;
  primaryIrrigation: IrrigationType;
  waterSource: string;
  center: GeoPoint;
  boundary: GeoPoint[];
  boundarySource?: BoundarySource;
  primaryCrop?: string;
  primaryVariety?: string;
  season?: Season;
  sowingDate?: string;
  expectedHarvestDate?: string;
  growthStage?: GrowthStage;
  cropCondition?: CropCondition;
  waterStatusPct?: number;
  /** Optional farmer-defined sub-fields ONLY — never auto-generated. */
  fields: FieldPlot[];
  history: FarmHistoryEvent[];
  establishedYear: number;
  isSample?: boolean;
  archived?: boolean;
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFarmInput {
  name: string;
  countryCode?: string;
  village: string;
  district: string;
  state: string;
  soilType: SoilType;
  primaryIrrigation: IrrigationType;
  waterSource: string;
  center: GeoPoint;
  boundary: GeoPoint[];
  boundarySource?: BoundarySource;
  totalAreaAcres: number;
  primaryCrop?: string;
  primaryVariety?: string;
  season?: Season;
  sowingDate?: string;
  expectedHarvestDate?: string;
  growthStage?: GrowthStage;
  cropCondition?: CropCondition;
}
