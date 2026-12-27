import registryJson from "@/data/disease-model-registry.json";

export type CoverageStatus = "supported" | "partial" | "not_yet_supported";
export type ModelRuntime = "transformers_vit" | "timm_convnext";

export interface DiseaseModelSpec {
  modelId: string;
  displayName: string;
  runtime: ModelRuntime;
  architecture: string;
  baseModel: string;
  weightsFile: string;
  requiredFiles: string[];
  weightsSizeMb: number;
  minWeightBytes: number;
  license: string;
  licenseNote: string;
  datasetProvenance: string;
  validationEvidence: string;
  multiCrop: boolean;
  hasHealthyClass: boolean;
  hasInvalidClass: boolean;
  uncertainThresholdPct: number;
  outOfDomainThresholdPct: number;
  inputSize: number;
  mean?: [number, number, number];
  std?: [number, number, number];
  classes: string[];
  limitations: string[];
}

export interface CropDiseaseEntry {
  cropId: string;
  displayName: string;
  displayNameTe: string;
  sourceInRepo: string;
  aliases: string[];
  coverageStatus: CoverageStatus;
  primaryModelId: string | null;
  fallbackModelId: string | null;
  expectedClassPrefixes: string[];
  healthyClassAvailable: boolean;
  notesEn: string;
  notesTe: string;
  symptomGuidanceEn?: string[];
  symptomGuidanceTe?: string[];
  futureDataNeeded?: string;
}

export interface DiseaseModelRegistry {
  schemaVersion: string;
  updatedAt: string;
  models: Record<string, DiseaseModelSpec>;
  crops: CropDiseaseEntry[];
}

export const DISEASE_REGISTRY = registryJson as unknown as DiseaseModelRegistry;

export interface ResolvedCropRoute {
  matched: boolean;
  cropId: string;
  displayName: string;
  displayNameTe: string;
  coverageStatus: CoverageStatus;
  cropEntry: CropDiseaseEntry | null;
  modelSpec: DiseaseModelSpec | null;
  fallbackModelSpec: DiseaseModelSpec | null;
  modelId: string | null;
  notesEn: string;
  notesTe: string;
  symptomGuidanceEn: string[];
  symptomGuidanceTe: string[];
  futureDataNeeded?: string;
}

const DEFAULT_SYMPTOM_STEPS_EN = [
  "Capture one sharp daylight photo of a single affected leaf and one photo of the whole plant.",
  "Inspect the underside of leaves for insects, mites, eggs, or powdery residue.",
  "Do NOT spray chemical pesticides before a local agriculture officer or KVK confirms the cause.",
];

const DEFAULT_SYMPTOM_STEPS_TE = [
  "పగటి వెలుతురులో ప్రభావితమైన ఒక ఆకు మరియు మొత్తం మొక్క ఫోటో తీయండి.",
  "ఆకుల కింద పురుగులు, నల్లి లేదా తెల్ల పొడి ఉన్నాయో చూడండి.",
  "వ్యవసాయ అధికారి లేదా KVK నిర్ధారణ లేకుండా రసాయన మందులు పిచికారీ చేయకండి.",
];

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Resolves any user-provided crop ID, display name, or regional alias to its exact
 * coverage entry and verified model spec. Never silently routes unsupported crops
 * to an unrelated crop's classifier.
 */
export function resolveCropDiseaseRoute(rawCropInput: string): ResolvedCropRoute {
  const cleaned = normalize(rawCropInput || "");

  let found: CropDiseaseEntry | undefined;
  if (cleaned) {
    // 1. Exact cropId, displayName, or alias match
    found = DISEASE_REGISTRY.crops.find((c) => {
      if (normalize(c.cropId) === cleaned) return true;
      if (normalize(c.displayName) === cleaned) return true;
      if (normalize(c.displayNameTe) === cleaned) return true;
      return c.aliases.some((a) => normalize(a) === cleaned);
    });

    // 2. Safe substring match for inputs like "Desi Cotton (RCH-659)" or "IR-64 Paddy"
    if (!found) {
      found = DISEASE_REGISTRY.crops.find((c) =>
        c.aliases.some((a) => a.length >= 4 && cleaned.includes(normalize(a)))
      );
    }
  }

  if (!found) {
    const label = rawCropInput.trim() || "Unknown crop";
    return {
      matched: false,
      cropId: "unknown",
      displayName: label,
      displayNameTe: label,
      coverageStatus: "not_yet_supported",
      cropEntry: null,
      modelSpec: null,
      fallbackModelSpec: null,
      modelId: null,
      notesEn: `"${label}" is not in AgriSphere's verified disease-model registry yet. We never route unlisted crops to an unrelated classifier.`,
      notesTe: `"${label}" పంటకు ధృవీకరించబడిన ఫోటో మోడల్ ఇంకా లేదు. మేము వేరే పంట మోడల్‌ను దీనికి వాడము.`,
      symptomGuidanceEn: DEFAULT_SYMPTOM_STEPS_EN,
      symptomGuidanceTe: DEFAULT_SYMPTOM_STEPS_TE,
    };
  }

  const primary = found.primaryModelId ? DISEASE_REGISTRY.models[found.primaryModelId] ?? null : null;
  const fallback = found.fallbackModelId ? DISEASE_REGISTRY.models[found.fallbackModelId] ?? null : null;

  return {
    matched: true,
    cropId: found.cropId,
    displayName: found.displayName,
    displayNameTe: found.displayNameTe,
    coverageStatus: primary ? found.coverageStatus : "not_yet_supported",
    cropEntry: found,
    modelSpec: primary,
    fallbackModelSpec: fallback,
    modelId: primary?.modelId ?? null,
    notesEn: found.notesEn,
    notesTe: found.notesTe,
    symptomGuidanceEn: found.symptomGuidanceEn ?? DEFAULT_SYMPTOM_STEPS_EN,
    symptomGuidanceTe: found.symptomGuidanceTe ?? DEFAULT_SYMPTOM_STEPS_TE,
    futureDataNeeded: found.futureDataNeeded,
  };
}

export function getCoverageSummary() {
  const counts = { total: 0, supported: 0, partial: 0, not_yet_supported: 0 };
  for (const crop of DISEASE_REGISTRY.crops) {
    counts.total += 1;
    counts[crop.coverageStatus] += 1;
  }
  return counts;
}
