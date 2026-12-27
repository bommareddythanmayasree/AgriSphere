import { NextRequest, NextResponse } from "next/server";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { resolveCropDiseaseRoute } from "@/lib/ml/diseaseRegistry";
import {
  analyzeLeafImage,
  DiseaseClassifierError,
  MAX_IMAGE_BYTES,
} from "@/lib/ml/diseaseWorker";

export const dynamic = "force-dynamic";

/**
 * Crop-aware multi-model disease screening endpoint:
 * 1) multipart/form-data with `image` + `cropName` -> routes dynamically via data/disease-model-registry.json
 *    - Supported / Partial crop -> runs lazy-loaded model in persistent Python worker
 *    - Not yet supported crop   -> refuses to silently route to an unrelated model; returns honest symptom guidance
 * 2) application/json symptom-only triage -> safe non-diagnostic guidance (never invents labels!)
 */
export async function POST(req: NextRequest) {
  const contentType = req.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    let tmpDir = "";
    try {
      const form = await req.formData();
      const file = form.get("image") as File | null;
      const cropName = String(form.get("cropName") ?? "").trim() || "Crop";
      const useFallback = String(form.get("useFallback") ?? "").toLowerCase() === "true";

      if (!file || file.size === 0) {
        return NextResponse.json(
          {
            modelConnected: false,
            status: "invalid_image",
            errorCode: "invalid_image",
            error: "Please choose a valid leaf photo before analyzing.",
          },
          { status: 400 }
        );
      }

      if (file.size > MAX_IMAGE_BYTES) {
        const maxMb = (MAX_IMAGE_BYTES / (1024 * 1024)).toFixed(0);
        const actualMb = (file.size / (1024 * 1024)).toFixed(1);
        return NextResponse.json(
          {
            modelConnected: false,
            status: "oversized_image",
            errorCode: "oversized_image",
            error: `Image is too large (${actualMb} MB). Maximum allowed size is ${maxMb} MB.`,
          },
          { status: 413 }
        );
      }

      if (!file.type.startsWith("image/")) {
        return NextResponse.json(
          {
            modelConnected: false,
            status: "invalid_image",
            errorCode: "invalid_image",
            error: "Only image files (JPEG, PNG, WebP) are supported.",
          },
          { status: 400 }
        );
      }

      // Dynamic crop-aware routing from the central registry
      const route = resolveCropDiseaseRoute(cropName);
      if (route.coverageStatus === "not_yet_supported" || !route.modelSpec) {
        return NextResponse.json(
          {
            modelConnected: false,
            status: "unsupported_crop",
            errorCode: "unsupported_crop",
            cropId: route.cropId,
            cropName: route.displayName,
            cropNameTe: route.displayNameTe,
            coverageStatus: "not_yet_supported",
            cropSupported: false,
            unsupportedCropNote: route.notesEn,
            unsupportedCropNoteTe: route.notesTe,
            recommendedStepsEn: route.symptomGuidanceEn,
            recommendedStepsTe: route.symptomGuidanceTe,
            futureDataNeeded: route.futureDataNeeded ?? null,
            diagnosisDisclaimer:
              "No verified image classifier is enabled for this crop. AgriSphere refuses to route it to an unrelated crop model or fabricate a diagnosis.",
            provenance: {
              origin: "reference",
              source: "AgriSphere Multi-Model Crop Coverage Registry",
              timestamp: new Date().toISOString(),
            },
          },
          { status: 200 }
        );
      }

      const selectedModel =
        useFallback && route.fallbackModelSpec ? route.fallbackModelSpec : route.modelSpec;

      tmpDir = await mkdtemp(path.join(os.tmpdir(), "agrisphere-img-"));
      const rawExt = path.extname(file.name || "").toLowerCase();
      const safeExt = [".jpg", ".jpeg", ".png", ".webp", ".bmp", ".gif"].includes(rawExt)
        ? rawExt
        : ".jpg";
      const imgPath = path.join(tmpDir, `leaf${safeExt}`);
      const buffer = Buffer.from(await file.arrayBuffer());
      await writeFile(imgPath, buffer);

      const modelRes = await analyzeLeafImage(imgPath, {
        modelId: selectedModel.modelId,
        cropId: route.cropId,
        cropName: route.displayName,
      });

      return NextResponse.json({
        ...modelRes,
        cropId: route.cropId,
        cropName: route.displayName,
        cropNameTe: route.displayNameTe,
        coverageStatus: route.coverageStatus,
        cropSupported: true,
        coverageNoteEn: route.notesEn,
        coverageNoteTe: route.notesTe,
        diagnosisDisclaimer:
          "Suspected visual pattern ONLY — NOT a confirmed lab diagnosis. Verify uncertain or serious cases with your local agriculture officer / KVK before spraying any chemicals.",
        provenance: {
          origin: modelRes.modelConnected ? "model_prediction" : "reference",
          source: `${selectedModel.modelId} (Hugging Face, ${selectedModel.license})`,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (err) {
      if (err instanceof DiseaseClassifierError) {
        return NextResponse.json(
          {
            modelConnected: false,
            status: err.code,
            errorCode: err.code,
            error: err.message,
            diagnosisDisclaimer: "No diagnosis produced — consult a local agronomist.",
          },
          { status: err.httpStatus }
        );
      }

      return NextResponse.json(
        {
          modelConnected: false,
          status: "classifier_unavailable",
          errorCode: "classifier_unavailable",
          error: err instanceof Error ? err.message : "Image analysis failed.",
          diagnosisDisclaimer: "No diagnosis produced — consult a local agronomist.",
        },
        { status: 503 }
      );
    } finally {
      if (tmpDir) {
        await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
      }
    }
  }

  // Backward-compatible JSON symptom-only triage
  try {
    const body = await req.json();
    const { cropName = "Crop", symptoms = [], fileName = "upload" } = body ?? {};
    const externalModelUrl = process.env.PLANT_DISEASE_MODEL_URL?.trim();

    if (externalModelUrl) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(externalModelUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cropName, symptoms, fileName }),
          signal: controller.signal,
        });
        if (!res.ok) {
          return NextResponse.json(
            { modelConnected: false, status: "external_error", error: `HTTP ${res.status}` },
            { status: 502 }
          );
        }
        return NextResponse.json({ modelConnected: true, status: "predicted", ...(await res.json()) });
      } finally {
        clearTimeout(timer);
      }
    }

    const route = resolveCropDiseaseRoute(String(cropName));
    return NextResponse.json({
      modelConnected: false,
      status: "triage_only",
      cropId: route.cropId,
      coverageStatus: route.coverageStatus,
      diagnosis: null,
      confidencePct: null,
      messageEn:
        route.coverageStatus === "not_yet_supported"
          ? `Symptom-only note saved. ${route.notesEn}`
          : `Symptom-only submission logged safely. Upload a ${route.displayName} leaf photo to screen with ${route.modelSpec?.displayName}.`,
      messageTe:
        route.coverageStatus === "not_yet_supported"
          ? `లక్షణాల గమనిక భద్రపరచబడింది. ${route.notesTe}`
          : `లక్షణాల గమనిక భద్రపరచబడింది. ${route.displayNameTe} ఆకు ఫోటో అప్‌లోడ్ చేస్తే మోడల్ పరిశీలిస్తుంది.`,
      recommendedStepsEn: route.symptomGuidanceEn,
      recommendedStepsTe: route.symptomGuidanceTe,
      provenance: {
        origin: "reference",
        source: "AgriSphere Safe Triage Workflow",
        timestamp: new Date().toISOString(),
      },
    });
  } catch {
    return NextResponse.json({ error: "Invalid analysis payload." }, { status: 400 });
  }
}
