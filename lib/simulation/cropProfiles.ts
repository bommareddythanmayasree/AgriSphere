export type CropRootStyle =
  | "paddy"
  | "groundnut"
  | "cotton"
  | "maize"
  | "wheat"
  | "onion"
  | "soybean";

export interface CropSimProfile {
  cropKey: CropRootStyle;
  displayName: string;
  displayNameTe: string;
  /** Dedicated photorealistic base field image matching unified morning camera perspective. */
  imageSrc: string;
  hasDedicatedPhoto: boolean;
  /** Documented typical effective root-zone depth (cm, FAO-56 Table 22 indicative mid-season). */
  rootDepthCm: number;
  /** FAO-56 readily available soil-water depletion fraction (p) before stress begins. */
  depletionFractionP: number;
  /** True only for flooded/bunded lowland rice (paddy) using standing-water balance. */
  isPaddy: boolean;
  rootLabelEn: string;
  rootLabelTe: string;
  /** Scientific source/assumption label shown transparently in UI. */
  sourceNote: string;
  /** Optional unique botanical feature shown in soil cross-section. */
  belowGroundNoteEn?: string;
}

export const CROP_SIM_PROFILES: Record<CropRootStyle, CropSimProfile> = {
  paddy: {
    cropKey: "paddy",
    displayName: "Rice (Paddy)",
    displayNameTe: "వరి (ప్యాడీ)",
    imageSrc: "/images/simulator/paddy-field-base.jpg",
    hasDedicatedPhoto: true,
    rootDepthCm: 35,
    depletionFractionP: 0.2,
    isPaddy: true,
    rootLabelEn: "Dense fibrous rice mat (~35 cm)",
    rootLabelTe: "వరి లోతులేని పీచు వేర్లు (~35 cm)",
    sourceNote: "FAO-56 indicative rice root depth & standing-water balance (percolation + seepage)",
    belowGroundNoteEn: "Standing water film maintains anoxic surface layer; puddled subsoil slows percolation.",
  },
  groundnut: {
    cropKey: "groundnut",
    displayName: "Groundnut",
    displayNameTe: "వేరుశనగ",
    imageSrc: "/images/simulator/groundnut-field-base.jpg",
    hasDedicatedPhoto: true,
    rootDepthCm: 45,
    depletionFractionP: 0.5,
    isPaddy: false,
    rootLabelEn: "Groundnut peg/pod zone & taproot (~45 cm)",
    rootLabelTe: "వేరుశనగ ఊడలు & కాయల ప్రాంతం (~45 cm)",
    sourceNote: "FAO-56 Table 22 indicative groundnut (peanut) root depth & p=0.50",
    belowGroundNoteEn: "Gynophores (pegs) penetrate top 0–10 cm to form pods underground — loose moist topsoil matters.",
  },
  cotton: {
    cropKey: "cotton",
    displayName: "Cotton",
    displayNameTe: "పత్తి",
    imageSrc: "/images/simulator/cotton-field-base.jpg",
    hasDedicatedPhoto: true,
    rootDepthCm: 95,
    depletionFractionP: 0.65,
    isPaddy: false,
    rootLabelEn: "Cotton deep taproot & laterals (~95 cm)",
    rootLabelTe: "పత్తి లోతైన తల్లివేరు (~95 cm)",
    sourceNote: "FAO-56 Table 22 indicative cotton root depth (0.9–1.7 m, scaled 0–100 cm view) & p=0.65",
    belowGroundNoteEn: "Deep taproot accesses deeper subsoil moisture than shallow-rooted crops.",
  },
  maize: {
    cropKey: "maize",
    displayName: "Maize",
    displayNameTe: "మొక్కజొన్న",
    imageSrc: "/images/simulator/maize-field-base.jpg",
    hasDedicatedPhoto: true,
    rootDepthCm: 85,
    depletionFractionP: 0.55,
    isPaddy: false,
    rootLabelEn: "Maize brace & deep fibrous roots (~85 cm)",
    rootLabelTe: "మొక్కజొన్న లోతైన పీచు వేర్లు (~85 cm)",
    sourceNote: "FAO-56 Table 22 indicative maize root depth & p=0.55",
    belowGroundNoteEn: "Brace roots anchor tall stalks; peak water sensitivity occurs at tasseling/silking.",
  },
  wheat: {
    cropKey: "wheat",
    displayName: "Wheat",
    displayNameTe: "గోధుమలు",
    imageSrc: "/images/simulator/wheat-field-base.jpg",
    hasDedicatedPhoto: true,
    rootDepthCm: 75,
    depletionFractionP: 0.55,
    isPaddy: false,
    rootLabelEn: "Wheat crown & fibrous web (~75 cm)",
    rootLabelTe: "గోధుమ కిరీట వేర్లు (~75 cm)",
    sourceNote: "FAO-56 Table 22 indicative winter/spring wheat root depth & p=0.55",
    belowGroundNoteEn: "Crown root initiation (CRI) stage is critical for tillering establishment.",
  },
  onion: {
    cropKey: "onion",
    displayName: "Onion",
    displayNameTe: "ఉల్లిపాయలు",
    imageSrc: "/images/simulator/onion-field-base.jpg",
    hasDedicatedPhoto: true,
    rootLabelEn: "Onion bulb & shallow roots (~25 cm)",
    rootLabelTe: "ఉల్లిపాయ గడ్డ & లోతులేని వేర్లు (~25 cm)",
    rootDepthCm: 25,
    depletionFractionP: 0.3,
    isPaddy: false,
    sourceNote: "FAO-56 Table 22 indicative dry onion root depth (0.25–0.4 m) & p=0.30",
    belowGroundNoteEn: "Very shallow fibrous roots require lighter, more frequent irrigation than deep-rooted crops.",
  },
  soybean: {
    cropKey: "soybean",
    displayName: "Soybean",
    displayNameTe: "సోయాబీన్",
    imageSrc: "/images/simulator/groundnut-field-base.jpg",
    hasDedicatedPhoto: false,
    rootDepthCm: 65,
    depletionFractionP: 0.5,
    isPaddy: false,
    rootLabelEn: "Soybean taproot & nodules (~65 cm)",
    rootLabelTe: "సోయాబీన్ వేర్లు & కణుపులు (~65 cm)",
    sourceNote: "FAO-56 Table 22 indicative soybean root depth & p=0.50 (neutral legume canopy image)",
    belowGroundNoteEn: "Rhizobium root nodules fix atmospheric nitrogen in aerated, moist topsoil.",
  },
};

export function resolveCropSimProfile(cropName?: string): CropSimProfile {
  const c = (cropName ?? "").toLowerCase();
  if (c.includes("rice") || c.includes("paddy")) return CROP_SIM_PROFILES.paddy;
  if (c.includes("groundnut") || c.includes("peanut")) return CROP_SIM_PROFILES.groundnut;
  if (c.includes("maize") || c.includes("corn")) return CROP_SIM_PROFILES.maize;
  if (c.includes("wheat")) return CROP_SIM_PROFILES.wheat;
  if (c.includes("onion")) return CROP_SIM_PROFILES.onion;
  if (c.includes("soy")) return CROP_SIM_PROFILES.soybean;
  return CROP_SIM_PROFILES.cotton;
}
