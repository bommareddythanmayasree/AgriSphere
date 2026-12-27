import { NextRequest, NextResponse } from "next/server";
import { DISEASE_REGISTRY, resolveCropDiseaseRoute } from "@/lib/ml/diseaseRegistry";
import { getDiseaseWorkerStatus, MAX_IMAGE_BYTES } from "@/lib/ml/diseaseWorker";

export const dynamic = "force-dynamic";

/**
 * Non-blocking read-only status & complete crop coverage registry endpoint.
 * Never spawns Python or downloads weights on GET.
 */
export async function GET(req: NextRequest) {
  const cropParam = req.nextUrl.searchParams.get("crop")?.trim() ?? "";
  const resolved = cropParam ? resolveCropDiseaseRoute(cropParam) : null;
  const status = getDiseaseWorkerStatus(resolved?.modelId ?? null);

  const crops = DISEASE_REGISTRY.crops.map((crop) => {
    const spec = crop.primaryModelId ? DISEASE_REGISTRY.models[crop.primaryModelId] : null;
    const cacheInfo = crop.primaryModelId ? status.cachedModels[crop.primaryModelId] : null;
    return {
      cropId: crop.cropId,
      displayName: crop.displayName,
      displayNameTe: crop.displayNameTe,
      sourceInRepo: crop.sourceInRepo,
      coverageStatus: crop.coverageStatus,
      modelId: crop.primaryModelId,
      modelDisplayName: spec?.displayName ?? null,
      weightsSizeMb: spec?.weightsSizeMb ?? null,
      license: spec?.license ?? null,
      cachePresent: cacheInfo?.cachePresent ?? false,
      loadedInMemory: cacheInfo?.loadedInMemory ?? false,
      healthyClassAvailable: crop.healthyClassAvailable,
      supportedClasses: spec?.classes ?? [],
      numClasses: spec?.classes.length ?? 0,
      hasInvalidClass: spec?.hasInvalidClass ?? false,
      datasetProvenance: spec?.datasetProvenance ?? null,
      validationEvidence: spec?.validationEvidence ?? null,
      notesEn: crop.notesEn,
      notesTe: crop.notesTe,
      symptomGuidanceEn: crop.symptomGuidanceEn ?? [],
      symptomGuidanceTe: crop.symptomGuidanceTe ?? [],
      futureDataNeeded: crop.futureDataNeeded ?? null,
    };
  });

  return NextResponse.json({
    ...status,
    maxImageBytes: MAX_IMAGE_BYTES,
    selectedCropRoute: resolved
      ? {
          matched: resolved.matched,
          cropId: resolved.cropId,
          displayName: resolved.displayName,
          displayNameTe: resolved.displayNameTe,
          coverageStatus: resolved.coverageStatus,
          modelId: resolved.modelId,
          modelDisplayName: resolved.modelSpec?.displayName ?? null,
          weightsSizeMb: resolved.modelSpec?.weightsSizeMb ?? null,
          cachePresent: resolved.modelId ? status.cachedModels[resolved.modelId]?.cachePresent ?? false : false,
          loadedInMemory: resolved.modelId ? status.cachedModels[resolved.modelId]?.loadedInMemory ?? false : false,
          healthyClassAvailable: resolved.modelSpec?.hasHealthyClass ?? false,
          hasInvalidClass: resolved.modelSpec?.hasInvalidClass ?? false,
          numClasses: resolved.modelSpec?.classes.length ?? 0,
          notesEn: resolved.notesEn,
          notesTe: resolved.notesTe,
          symptomGuidanceEn: resolved.symptomGuidanceEn,
          symptomGuidanceTe: resolved.symptomGuidanceTe,
          futureDataNeeded: resolved.futureDataNeeded ?? null,
        }
      : null,
    crops,
  });
}
