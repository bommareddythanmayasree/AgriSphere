"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Loader2,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { DataNotice } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAsyncData, useFarmContext, useVoice } from "@/hooks";
import { formatDateShort } from "@/lib/format";
import { getCopy } from "@/lib/i18n";
import {
  DISEASE_REGISTRY,
  getCoverageSummary,
  resolveCropDiseaseRoute,
  type CoverageStatus,
} from "@/lib/ml/diseaseRegistry";
import { referenceDataService } from "@/services";

const SYMPTOMS = [
  { id: "yellow", en: "Yellow leaves", te: "పసుపు ఆకులు" },
  { id: "spots", en: "Brown spots", te: "గోధుమ మచ్చలు" },
  { id: "white", en: "White powder", te: "తెల్ల పొడి" },
  { id: "wilt", en: "Drooping plant", te: "వాడిపోతున్న మొక్క" },
  { id: "holes", en: "Insect holes", te: "పురుగు రంధ్రాలు" },
  { id: "curl", en: "Curled leaves", te: "ముడుచుకున్న ఆకులు" },
];

type WorkflowPhase =
  | "idle"
  | "uploaded"
  | "initializing"
  | "analyzing"
  | "completed"
  | "unavailable"
  | "unsuitable";

interface CachedModelInfo {
  modelId: string;
  cachePresent: boolean;
  weightsBytes: number;
  loadedInMemory: boolean;
}

interface WorkerStatusInfo {
  state: "uninitialized" | "initializing" | "ready" | "error";
  stage: "idle" | "starting_python" | "downloading" | "loading" | "ready" | "evicted" | "error";
  activeModelId: string | null;
  loadedModels: string[];
  modelId: string;
  cachePresent: boolean;
  cacheWeightsBytes: number;
  registeredModels: number;
  coverageSummary: { total: number; supported: number; partial: number; not_yet_supported: number };
  cachedModels: Record<string, CachedModelInfo>;
  numClasses: number;
  maxImageBytes: number;
  timings?: {
    importMs?: number;
    downloadMs?: number;
    loadMs?: number;
    lastInferenceMs?: number;
    cacheHit?: boolean;
    device?: string;
  };
  lastError?: { code: string; message: string; at: string } | null;
}

interface DiseaseApiResult {
  modelConnected?: boolean;
  modelId?: string;
  modelDisplayName?: string;
  runtime?: string;
  license?: string;
  datasetProvenance?: string;
  validationEvidence?: string;
  status?: string;
  errorCode?: string;
  coverageStatus?: CoverageStatus;
  cropMismatch?: boolean;
  isUncertain?: boolean;
  isOutOfDomain?: boolean;
  cropSupported?: boolean;
  topLabel?: string;
  topLabelFormatted?: string;
  confidencePct?: number | null;
  confidenceExplanationEn?: string;
  confidenceExplanationTe?: string;
  top3?: { label?: string; labelFormatted: string; confidencePct: number }[];
  unsupportedCropNote?: string;
  unsupportedCropNoteTe?: string;
  coverageNoteEn?: string;
  coverageNoteTe?: string;
  diagnosisDisclaimer?: string;
  limitations?: string[];
  error?: string;
  recommendedStepsEn?: string[];
  recommendedStepsTe?: string[];
  messageEn?: string;
  messageTe?: string;
  timings?: {
    importMs?: number;
    downloadMs?: number;
    loadMs?: number;
    inferenceMs?: number;
    cacheHit?: boolean;
    device?: string;
    loadedModelsCount?: number;
  };
}

const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;
const STATIC_SUMMARY = getCoverageSummary();

/** Strip personal owner handle from public-facing model IDs while preserving backend HF routing. */
function formatDisplayModelId(modelId?: string | null): string {
  if (!modelId) return "";
  if (/yaswanth/i.test(modelId)) {
    const parts = modelId.split("/");
    return parts.length > 1 ? `ViT Cotton Leaf Model (${parts[1]})` : "ViT Cotton Leaf Model";
  }
  return modelId;
}

export function CropHealthModule() {
  const { selectedFarm, language, addActivity } = useFarmContext();
  const [followUpScheduled, setFollowUpScheduled] = useState(false);
  const isTe = language === "te";
  const copy = getCopy(language);
  const voice = useVoice(language);
  const logsState = useAsyncData(() => referenceDataService.listHealthLogs(), []);

  const initialCrop = useMemo(
    () => resolveCropDiseaseRoute(selectedFarm?.primaryCrop ?? "Wheat").cropId,
    [selectedFarm?.primaryCrop]
  );

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [selectedCropId, setSelectedCropId] = useState<string>(initialCrop === "unknown" ? "wheat" : initialCrop);
  const [useLightweightFallback, setUseLightweightFallback] = useState(false);
  const [coverageFilter, setCoverageFilter] = useState<"all" | CoverageStatus>("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [phase, setPhase] = useState<WorkflowPhase>("idle");
  const [noteSavedForCurrent, setNoteSavedForCurrent] = useState(false);
  const [apiResult, setApiResult] = useState<DiseaseApiResult | null>(null);
  const [workerStatus, setWorkerStatus] = useState<WorkerStatusInfo | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const runActiveRef = useRef(false);

  const activeRoute = useMemo(() => resolveCropDiseaseRoute(selectedCropId), [selectedCropId]);
  const effectiveModelSpec = useMemo(() => {
    if (useLightweightFallback && activeRoute.fallbackModelSpec) {
      return activeRoute.fallbackModelSpec;
    }
    return activeRoute.modelSpec;
  }, [activeRoute, useLightweightFallback]);

  const effectiveCacheInfo = effectiveModelSpec
    ? workerStatus?.cachedModels?.[effectiveModelSpec.modelId] ?? null
    : null;

  const fetchWorkerStatus = useCallback(async (cropIdOverride?: string) => {
    try {
      const target = cropIdOverride ?? selectedCropId;
      const res = await fetch(`/api/crop-health/status?crop=${encodeURIComponent(target)}`, {
        cache: "no-store",
      });
      if (!res.ok) return null;
      const data = (await res.json()) as WorkerStatusInfo;
      setWorkerStatus(data);
      return data;
    } catch {
      return null;
    }
  }, [selectedCropId]);

  useEffect(() => {
    const resolved = resolveCropDiseaseRoute(selectedFarm?.primaryCrop ?? "Wheat");
    if (resolved.cropId !== "unknown") {
      setSelectedCropId(resolved.cropId);
      setUseLightweightFallback(false);
    }
  }, [selectedFarm?.id, selectedFarm?.primaryCrop]);

  useEffect(() => {
    fetchWorkerStatus(selectedCropId);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [selectedCropId, fetchWorkerStatus]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const stopPolling = useCallback(() => {
    runActiveRef.current = false;
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const startPollingStatus = useCallback(() => {
    stopPolling();
    runActiveRef.current = true;
    pollRef.current = setInterval(async () => {
      if (!runActiveRef.current) return;
      const status = await fetchWorkerStatus(selectedCropId);
      if (!status || !runActiveRef.current) return;
      if (status.stage === "downloading" || status.stage === "loading" || status.stage === "starting_python") {
        setPhase("initializing");
      } else if (status.state === "ready") {
        setPhase("analyzing");
      }
    }, 1000);
  }, [fetchWorkerStatus, selectedCropId, stopPolling]);

  const infoText = isTe
    ? `మొత్తం ${STATIC_SUMMARY.total} పంటలలో ${STATIC_SUMMARY.supported} పంటలకు పూర్తి ఫోటో మద్దతు, ${STATIC_SUMMARY.partial} పంటలకు పాక్షిక మద్దతు మరియు ${STATIC_SUMMARY.not_yet_supported} పంటలకు లక్షణాల ఆధారిత మార్గదర్శకత్వం ఉంది.`
    : `Across all ${STATIC_SUMMARY.total} AgriSphere crops: ${STATIC_SUMMARY.supported} Supported by verified pretrained classifiers, ${STATIC_SUMMARY.partial} Partially Supported (limited dataset/scope), and ${STATIC_SUMMARY.not_yet_supported} Not Yet Supported (honest symptom guidance only — never routed to unrelated models).`;

  const groupedCrops = useMemo(() => {
    const supported = DISEASE_REGISTRY.crops.filter((c) => c.coverageStatus === "supported");
    const partial = DISEASE_REGISTRY.crops.filter((c) => c.coverageStatus === "partial");
    const unsupported = DISEASE_REGISTRY.crops.filter((c) => c.coverageStatus === "not_yet_supported");
    return { supported, partial, unsupported };
  }, []);

  const filteredRegistry = useMemo(() => {
    if (coverageFilter === "all") return DISEASE_REGISTRY.crops;
    return DISEASE_REGISTRY.crops.filter((c) => c.coverageStatus === coverageFilter);
  }, [coverageFilter]);

  function handleCropChange(nextCropId: string) {
    setSelectedCropId(nextCropId);
    setUseLightweightFallback(false);
    setApiResult(null);
    setNoteSavedForCurrent(false);
    if (imageFile) {
      setPhase("uploaded");
    } else {
      setPhase("idle");
    }
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);

    const maxBytes = workerStatus?.maxImageBytes ?? DEFAULT_MAX_BYTES;
    setImageFile(file);
    setPreviewUrl(file.type.startsWith("image/") ? URL.createObjectURL(file) : null);
    setFileName(file.name);
    setApiResult(null);
    setNoteSavedForCurrent(false);

    if (!file.type.startsWith("image/")) {
      setPhase("unsuitable");
      setApiResult({
        modelConnected: false,
        status: "invalid_image",
        errorCode: "invalid_image",
        error: isTe
          ? "దయచేసి చెల్లుబాటు అయ్యే ఫోటో ఫైల్ (JPEG, PNG, WebP) ఎంచుకోండి."
          : "Only image files (JPEG, PNG, WebP) are supported.",
      });
      return;
    }

    if (file.size > maxBytes) {
      const maxMb = (maxBytes / (1024 * 1024)).toFixed(0);
      setPhase("unsuitable");
      setApiResult({
        modelConnected: false,
        status: "oversized_image",
        errorCode: "oversized_image",
        error: isTe
          ? `ఈ ఫోటో పరిమాణం ఎక్కువగా ఉంది. గరిష్టంగా ${maxMb} MB వరకు మాత్రమే అనుమతించబడుతుంది.`
          : `Image is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maximum allowed size is ${maxMb} MB.`,
      });
      return;
    }

    setPhase("uploaded");
  }

  function clearPhoto() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(null);
    setPreviewUrl(null);
    setFileName("");
    setApiResult(null);
    setNoteSavedForCurrent(false);
    setPhase("idle");
  }

  function toggleSymptom(label: string) {
    setSelected((prev) => (prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]));
  }

  async function runClassification(saveNoteFirst: boolean) {
    if (!selectedFarm) return;
    const cropDisplay = activeRoute.displayName;
    const isUnsupported = activeRoute.coverageStatus === "not_yet_supported" || !effectiveModelSpec;

    setAnalyzing(true);
    setApiResult(null);

    const statusNow = await fetchWorkerStatus(selectedCropId);
    if (imageFile && !isUnsupported) {
      const alreadyLoaded = effectiveModelSpec
        ? statusNow?.loadedModels?.includes(effectiveModelSpec.modelId)
        : false;
      setPhase(alreadyLoaded ? "analyzing" : "initializing");
      startPollingStatus();
    } else {
      setPhase("analyzing");
    }

    try {
      if (saveNoteFirst && !noteSavedForCurrent) {
        const next = await referenceDataService.saveHealthLog({
          farmId: selectedFarm.id,
          cropName: cropDisplay,
          fileName: fileName || "Symptom note",
          symptomsSelected: selected,
          notes: notes.trim(),
        });
        logsState.setData(next);
        setNoteSavedForCurrent(true);
      }

      if (imageFile) {
        const form = new FormData();
        form.append("image", imageFile);
        form.append("cropName", selectedCropId);
        if (useLightweightFallback) {
          form.append("useFallback", "true");
        }
        const res = await fetch("/api/crop-health/analyze", { method: "POST", body: form });
        const data = (await res.json()) as DiseaseApiResult;
        stopPolling();
        setApiResult(data);

        if (data.status === "unsupported_crop") {
          setPhase("unsuitable");
        } else if (data.modelConnected && data.top3) {
          if (data.isOutOfDomain || data.cropMismatch || data.cropSupported === false) {
            setPhase("unsuitable");
          } else {
            setPhase("completed");
            setNotes("");
            setSelected([]);
          }
        } else if (data.errorCode === "invalid_image" || data.errorCode === "oversized_image") {
          setPhase("unsuitable");
        } else {
          setPhase("unavailable");
        }
      } else {
        const res = await fetch("/api/crop-health/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cropName: selectedCropId, symptoms: selected, fileName: "Symptom note" }),
        });
        const data = (await res.json()) as DiseaseApiResult;
        stopPolling();
        setApiResult(data);
        setPhase("completed");
        setNotes("");
        setSelected([]);
      }
    } catch {
      setApiResult({
        modelConnected: false,
        status: "classifier_unavailable",
        errorCode: "classifier_unavailable",
        error: isTe
          ? "సర్వర్‌ను సంప్రదించలేకపోయాము. మీ ఫోటో మరియు గమనిక సురక్షితంగా ఉన్నాయి — మళ్లీ ప్రయత్నించండి."
          : "Could not reach the analysis service. Your photo and note are still here — please retry.",
      });
      setPhase("unavailable");
    } finally {
      stopPolling();
      setAnalyzing(false);
      fetchWorkerStatus(selectedCropId);
    }
  }

  async function handleAnalyzeAndSave(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarm || (!imageFile && selected.length === 0)) return;
    await runClassification(true);
  }

  async function handleRetryAnalysis() {
    if (!selectedFarm || !imageFile) return;
    await runClassification(false);
  }

  const logs = logsState.data ?? [];
  const geminiPrompt = apiResult?.topLabelFormatted
    ? `The crop-specific leaf classifier (${formatDisplayModelId(apiResult.modelId)}) returned a suspected visual match of "${apiResult.topLabelFormatted}" (${apiResult.confidencePct}% score${apiResult.isUncertain ? ", uncertain" : ""}${apiResult.cropMismatch ? ", crop mismatch warning" : ""}) for ${activeRoute.displayName}. Explain what this means, its limitations, and safe next steps before using any chemicals.`
    : "";

  const statusBadgeForCoverage = (status: CoverageStatus) => {
    if (status === "supported") {
      return {
        variant: "default" as const,
        label: isTe ? "మద్దతు ఉంది" : "Supported",
      };
    }
    if (status === "partial") {
      return {
        variant: "warning" as const,
        label: isTe ? "పాక్షిక మద్దతు" : "Partially supported",
      };
    }
    return {
      variant: "secondary" as const,
      label: isTe ? "లక్షణాల గైడ్ మాత్రమే" : "Not yet supported",
    };
  };

  const selectedBadge = statusBadgeForCoverage(activeRoute.coverageStatus);

  const initDetailMessage = (() => {
    const stage = workerStatus?.stage;
    const sizeNote = effectiveModelSpec ? ` (~${effectiveModelSpec.weightsSizeMb.toFixed(0)} MB)` : "";
    if (stage === "downloading") {
      return isTe
        ? `మొదటిసారి ${activeRoute.displayNameTe} మోడల్‌ను${sizeNote} డౌన్‌లోడ్ చేస్తున్నాము. తర్వాత ప్రతి విశ్లేషణ చాలా వేగంగా జరుగుతుంది.`
        : `Preparing the crop health analysis system. Downloading ${activeRoute.displayName} model weights${sizeNote} once — future checks will be much faster.`;
    }
    if (stage === "loading") {
      return isTe
        ? "పంట ఆరోగ్య విశ్లేషణ మోడల్‌ను మెమరీలోకి లోడ్ చేస్తున్నాము."
        : `Preparing the crop health analysis system. Loading ${activeRoute.displayName} weights into memory now.`;
    }
    return isTe
      ? "పంట ఆరోగ్య విశ్లేషణ సిస్టమ్‌ను సిద్ధం చేస్తున్నాము. మొదటిసారి కొంచెం ఎక్కువ సమయం పట్టవచ్చు."
      : "Preparing the crop health analysis system. This may take a little longer the first time.";
  })();

  const phaseBadge = (() => {
    switch (phase) {
      case "uploaded":
        return { variant: "secondary" as const, label: isTe ? "ఫోటో అప్‌లోడ్ అయింది" : "Image uploaded" };
      case "initializing":
        return { variant: "warning" as const, label: isTe ? "మొదటిసారి సిద్ధమవుతోంది" : "Initializing model" };
      case "analyzing":
        return { variant: "warning" as const, label: isTe ? "విశ్లేషిస్తోంది" : "Analyzing image" };
      case "completed":
        return { variant: "default" as const, label: isTe ? "విశ్లేషణ పూర్తయింది" : "Analysis completed" };
      case "unsuitable":
        return {
          variant: "warning" as const,
          label:
            apiResult?.status === "crop_mismatch"
              ? isTe ? "పంట సరిపోలలేదు" : "Crop mismatch warning"
              : apiResult?.status === "unsupported_crop"
              ? isTe ? "ఇంకా ఫోటో మోడల్ లేదు" : "No image model yet"
              : isTe ? "సరిపోదు / మళ్లీ తీయండి" : "Image unsuitable / unsupported",
        };
      case "unavailable":
        return { variant: "warning" as const, label: isTe ? "తాత్కాలికంగా అందుబాటులో లేదు" : "Temporarily unavailable" };
      default:
        return null;
    }
  })();

  const canRetry =
    Boolean(imageFile) &&
    !analyzing &&
    activeRoute.coverageStatus !== "not_yet_supported" &&
    (phase === "unavailable" ||
      (apiResult?.errorCode &&
        !["invalid_image", "oversized_image", "unsupported_crop"].includes(apiResult.errorCode)));

  const modelCacheLabel = !effectiveModelSpec
    ? isTe ? "మోడల్ లేదు (లక్షణాల మార్గదర్శకం)" : "No model — symptom guidance only"
    : effectiveCacheInfo?.loadedInMemory
    ? isTe ? "మెమరీలో సిద్ధంగా ఉంది (వేగవంతం)" : "Loaded in memory (fast)"
    : effectiveCacheInfo?.cachePresent
    ? isTe ? "డిస్క్‌లో సేవ్ ఉంది (మొదటిసారి లోడ్ అవుతుంది)" : "Cached on disk (lazy-loads on upload)"
    : isTe
    ? `మొదటిసారి డౌన్‌లోడ్ (~${effectiveModelSpec.weightsSizeMb.toFixed(0)} MB)`
    : `First upload downloads ~${effectiveModelSpec.weightsSizeMb.toFixed(0)} MB`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{copy.nav.health}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {isTe
              ? "ఏ పంటనైనా ఎంచుకోండి — ఆ పంటకు ప్రత్యేకమైన ధృవీకరించబడిన మోడల్ లేదా లక్షణాల మార్గదర్శకత్వం లభిస్తుంది."
              : "Select any AgriSphere crop — automatically routed to its verified classifier or honest symptom guidance."}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="rounded-full font-semibold"
          onClick={() => voice.speak(infoText, "health_info")}
        >
          {voice.speakingId === "health_info" && voice.isSpeaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          {copy.common.listen}
        </Button>
      </div>

      <DataNotice tone="info" title={isTe ? "బహుళ-మోడల్ పంట కవరేజ్:" : "Multi-Model Crop Coverage:"}>
        {infoText}
      </DataNotice>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={handleAnalyzeAndSave} className="lg:col-span-7 rounded-3xl border border-border bg-card p-5 sm:p-6 shadow-sm space-y-5">
          {/* Dynamic crop selector covering ALL 28 AgriSphere crops */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="disease-crop-select" className="text-sm font-bold text-foreground">
                {isTe ? "పంటను ఎంచుకోండి (28 పంటలు)" : "Select Crop (all 28 AgriSphere crops)"}
              </label>
              <Badge variant={selectedBadge.variant}>{selectedBadge.label}</Badge>
            </div>
            <select
              id="disease-crop-select"
              value={selectedCropId}
              onChange={(e) => handleCropChange(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <optgroup label={isTe ? `మద్దతు ఉన్న పంటలు (${groupedCrops.supported.length})` : `Supported — Verified Image Classifiers (${groupedCrops.supported.length})`}>
                {groupedCrops.supported.map((c) => (
                  <option key={c.cropId} value={c.cropId}>
                    {isTe ? `${c.displayNameTe} (${c.displayName})` : `${c.displayName} — ${c.displayNameTe}`}
                  </option>
                ))}
              </optgroup>
              <optgroup label={isTe ? `పాక్షిక మద్దతు (${groupedCrops.partial.length})` : `Partially Supported — Limited Scope (${groupedCrops.partial.length})`}>
                {groupedCrops.partial.map((c) => (
                  <option key={c.cropId} value={c.cropId}>
                    {isTe ? `${c.displayNameTe} (${c.displayName})` : `${c.displayName} — ${c.displayNameTe}`}
                  </option>
                ))}
              </optgroup>
              <optgroup label={isTe ? `ఇంకా ఫోటో మోడల్ లేనివి (${groupedCrops.unsupported.length})` : `Not Yet Supported — Symptom Guide Only (${groupedCrops.unsupported.length})`}>
                {groupedCrops.unsupported.map((c) => (
                  <option key={c.cropId} value={c.cropId}>
                    {isTe ? `${c.displayNameTe} (${c.displayName})` : `${c.displayName} — ${c.displayNameTe}`}
                  </option>
                ))}
              </optgroup>
            </select>

            <p className="text-xs text-muted-foreground leading-relaxed">
              {isTe ? activeRoute.notesTe : activeRoute.notesEn}
            </p>

            {/* Optional lightweight cached fallback selector (e.g., Rice/Maize -> cached 22 MB ViT-tiny) */}
            {activeRoute.fallbackModelSpec && (
              <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={useLightweightFallback}
                  onChange={(e) => setUseLightweightFallback(e.target.checked)}
                  className="rounded border-border"
                />
                <span>
                  {isTe
                    ? `వేగవంతమైన తేలికపాటి మోడల్ వాడండి (${activeRoute.fallbackModelSpec.weightsSizeMb} MB, తక్కువ వర్గాలు)`
                    : `Use fast cached ViT-tiny fallback (${activeRoute.fallbackModelSpec.weightsSizeMb} MB, 3 classes + Invalid rejection)`}
                </span>
              </label>
            )}
          </div>

          {activeRoute.coverageStatus === "not_yet_supported" && (
            <DataNotice
              tone="warning"
              title={isTe ? "ఈ పంటకు ఇంకా ఫోటో మోడల్ లేదు:" : "No image classifier enabled for this crop:"}
            >
              <div className="space-y-1.5">
                <p>
                  {isTe
                    ? "మేము వేరే పంట మోడల్‌ను దీనికి వాడి తప్పుడు ఫలితం చూపము. మీ ఫోటో మరియు లక్షణాల గమనికను ఇక్కడ భద్రపరచవచ్చు."
                    : "AgriSphere refuses to silently route this crop to an unrelated model. You can still attach your photo and save symptoms for your local agriculture officer."}
                </p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {(isTe ? activeRoute.symptomGuidanceTe : activeRoute.symptomGuidanceEn).map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
              </div>
            </DataNotice>
          )}

          {phaseBadge && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant={phaseBadge.variant} className="text-xs px-3 py-1">
                {phaseBadge.label}
              </Badge>
              {noteSavedForCurrent && (
                <span className="text-[11px] font-medium text-forest-800 flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isTe ? "గమనిక సురక్షితంగా భద్రపరచబడింది" : "Note saved safely locally"}
                </span>
              )}
            </div>
          )}

          <div className="rounded-2xl border-2 border-dashed border-forest-300 bg-sage-50/70 p-6 text-center">
            {previewUrl ? (
              <div className="space-y-3">
                <img
                  src={previewUrl}
                  alt="Crop photo preview"
                  className="mx-auto max-h-[250px] rounded-xl border border-border object-contain bg-card"
                />
                <div className="text-xs text-muted-foreground font-medium truncate max-w-full">
                  {fileName}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  disabled={analyzing}
                  onClick={clearPhoto}
                >
                  <Trash2 className="h-4 w-4" />
                  {isTe ? "ఫోటో తొలగించు" : "Remove Photo"}
                </Button>
              </div>
            ) : imageFile ? (
              <div className="space-y-3 py-2">
                <AlertTriangle className="mx-auto h-10 w-10 text-amber-600" />
                <p className="text-sm font-semibold text-foreground">{fileName}</p>
                <p className="text-xs text-muted-foreground">
                  {isTe ? "ఈ ఫైల్‌ను ఫోటోగా చూపించలేకపోయాము." : "Preview unavailable for this file."}
                </p>
                <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={clearPhoto}>
                  <Trash2 className="h-4 w-4" />
                  {isTe ? "ఫైల్ తొలగించు" : "Remove File"}
                </Button>
              </div>
            ) : (
              <label className="flex flex-col items-center cursor-pointer py-4">
                <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-forest-700 text-white shadow-md">
                  <Camera className="h-8 w-8" />
                </div>
                <span className="text-base font-bold text-foreground">
                  {isTe ? "ఆకు ఫోటో తీయండి లేదా ఎంచుకోండి" : "Take or Choose a Leaf Photo"}
                </span>
                <span className="mt-1 text-xs text-muted-foreground">
                  {effectiveModelSpec
                    ? isTe
                      ? `${activeRoute.displayNameTe} — ${effectiveModelSpec.classes.length} వర్గాలు (గరిష్టం 10 MB)`
                      : `${activeRoute.displayName} — ${effectiveModelSpec.classes.length} classes (JPEG/PNG/WebP, max 10 MB)`
                    : isTe
                    ? "లక్షణాల గమనిక కోసం ఫోటో జతచేయండి (గరిష్టం 10 MB)"
                    : "Attach a photo to log with symptoms for officer review (max 10 MB)"}
                </span>
                <input type="file" accept="image/*" capture="environment" onChange={handleFile} className="sr-only" />
              </label>
            )}
          </div>

          <div className="space-y-2">
            <span className="text-sm font-bold text-foreground block">
              {isTe ? "మీకు ఏమి కనిపిస్తోంది?" : "Observed Symptoms (optional)"}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {SYMPTOMS.map((s) => {
                const label = isTe ? s.te : s.en;
                const active = selected.includes(label);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleSymptom(label)}
                    className={`rounded-2xl border-2 px-3 py-2.5 text-xs font-semibold transition-all text-center ${
                      active ? "border-forest-700 bg-forest-50 text-forest-900" : "border-border bg-background text-muted-foreground"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder={isTe ? "చిన్న గమనిక (ఐచ్ఛికం)" : "Short note about what you noticed (optional)"}
          />

          <div className="flex flex-col sm:flex-row gap-2">
            <Button
              type="submit"
              size="lg"
              className="flex-1 rounded-full font-bold"
              disabled={analyzing || (!imageFile && selected.length === 0)}
            >
              {analyzing ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : imageFile && effectiveModelSpec ? (
                <Sparkles className="h-5 w-5" />
              ) : (
                <ClipboardCheck className="h-5 w-5" />
              )}
              {analyzing
                ? phase === "initializing"
                  ? isTe ? "సిస్టమ్ సిద్ధమవుతోంది..." : "Preparing Analysis System..."
                  : isTe ? "ఫోటో విశ్లేషిస్తోంది..." : "Analyzing Leaf Image..."
                : imageFile && effectiveModelSpec
                ? isTe ? `${activeRoute.displayNameTe} ఫోటో పరిశీలించి భద్రపరచండి` : "Analyze Photo & Save"
                : isTe ? "గమనిక భద్రపరచండి" : "Save Symptom Note"}
            </Button>

            {canRetry && (
              <Button
                type="button"
                size="lg"
                variant="outline"
                className="rounded-full font-bold"
                onClick={handleRetryAnalysis}
              >
                <RefreshCw className="h-4 w-4" />
                {isTe ? "మళ్లీ ప్రయత్నించండి" : "Retry Analysis"}
              </Button>
            )}
          </div>

          {analyzing && (
            <div className="rounded-2xl border border-forest-200 bg-forest-50/70 p-4 text-xs text-forest-950 flex items-start gap-3">
              <Loader2 className="h-5 w-5 animate-spin shrink-0 text-forest-700 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-sm">
                  {phase === "initializing"
                    ? isTe ? "పంట ఆరోగ్య విశ్లేషణ సిస్టమ్ సిద్ధమవుతోంది" : "Preparing the crop health analysis system"
                    : isTe ? "ఆకు ఫోటోను పరిశీలిస్తున్నాము..." : "Analyzing your leaf photo..."}
                </div>
                <p className="text-forest-900/80">
                  {phase === "initializing"
                    ? initDetailMessage
                    : isTe
                    ? "మోడల్ సిద్ధంగా ఉంది — చిత్రాన్ని పోల్చి చూస్తోంది."
                    : `Comparing visual leaf patterns using ${effectiveModelSpec?.displayName ?? "the selected model"}.`}
                </p>
              </div>
            </div>
          )}

          {apiResult && !analyzing && (
            <div className="rounded-2xl border-2 border-border bg-background p-4 space-y-3 text-xs">
              {apiResult.status === "unsupported_crop" ? (
                <div className="space-y-2.5">
                  <DataNotice
                    tone="warning"
                    title={isTe ? "ఈ పంటకు ఫోటో మోడల్ అందుబాటులో లేదు:" : "Image screening not yet supported for this crop:"}
                  >
                    {isTe ? apiResult.unsupportedCropNoteTe : apiResult.unsupportedCropNote}
                  </DataNotice>
                  <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                    {(isTe ? apiResult.recommendedStepsTe : apiResult.recommendedStepsEn)?.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                  {apiResult.diagnosisDisclaimer && (
                    <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                      {apiResult.diagnosisDisclaimer}
                    </p>
                  )}
                </div>
              ) : apiResult.modelConnected && apiResult.top3 ? (
                <div className="space-y-3">
                  {apiResult.cropMismatch && (
                    <DataNotice tone="warning" title={isTe ? "పంట సరిపోలలేదు:" : "Possible crop mismatch:"}>
                      {isTe
                        ? "మీరు ఎంచుకున్న పంటకు బదులుగా వేరే పంట ఆకు లక్షణాలు కనిపిస్తున్నాయి. సరైన పంటను ఎంచుకుని మళ్లీ ప్రయత్నించండి."
                        : "The photo visually resembles a different crop class than the one you selected. Verify the selected crop before trusting this match."}
                    </DataNotice>
                  )}

                  {apiResult.coverageStatus === "partial" && (apiResult.coverageNoteEn || apiResult.coverageNoteTe) && (
                    <DataNotice tone="warning" title={isTe ? "పాక్షిక మద్దతు:" : "Partial model coverage:"}>
                      {isTe ? apiResult.coverageNoteTe : apiResult.coverageNoteEn}
                    </DataNotice>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-sm text-foreground">
                      {isTe ? "అనుమానిత ఫలితం: " : "Suspected Match: "}
                      {apiResult.topLabelFormatted}
                    </span>
                    <Badge
                      variant={
                        apiResult.isOutOfDomain || apiResult.isUncertain || apiResult.cropMismatch
                          ? "warning"
                          : "secondary"
                      }
                    >
                      {apiResult.confidencePct}%{" "}
                      {apiResult.cropMismatch
                        ? isTe ? "(పంట సరిపోలలేదు)" : "(mismatch)"
                        : apiResult.isOutOfDomain
                        ? isTe ? "(సరిపోని ఫోటో)" : "(out of domain)"
                        : apiResult.isUncertain
                        ? isTe ? "(అనిశ్చితం)" : "(uncertain)"
                        : isTe ? "(నిర్ధారణ కాదు)" : "(similarity score)"}
                    </Badge>
                  </div>

                  {(apiResult.confidenceExplanationEn || apiResult.confidenceExplanationTe) && (
                    <p className="text-muted-foreground leading-relaxed">
                      {isTe ? apiResult.confidenceExplanationTe : apiResult.confidenceExplanationEn}
                    </p>
                  )}

                  <div className="space-y-1.5 rounded-xl bg-muted/40 p-3">
                    <div className="font-semibold text-[11px] uppercase tracking-wide text-muted-foreground">
                      {isTe ? "టాప్ 3 దృశ్య సారూప్యతలు" : "Top 3 visual matches"}
                    </div>
                    {apiResult.top3.map((p) => (
                      <div key={p.labelFormatted} className="space-y-1">
                        <div className="flex justify-between text-foreground">
                          <span>{p.labelFormatted}</span>
                          <span className="tabular-nums font-semibold">{p.confidencePct}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-border overflow-hidden">
                          <div
                            className="h-full rounded-full bg-forest-600"
                            style={{ width: `${Math.min(100, Math.max(2, p.confidencePct))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {(isTe ? apiResult.recommendedStepsTe : apiResult.recommendedStepsEn)?.length ? (
                    <div className="space-y-1">
                      <div className="font-bold text-foreground">
                        {isTe ? "తర్వాత తీసుకోవాల్సిన సురక్షిత చర్యలు" : "Recommended Safe Next Steps"}
                      </div>
                      <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                        {(isTe ? apiResult.recommendedStepsTe : apiResult.recommendedStepsEn)?.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {apiResult.timings && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground border-t border-border/60 pt-2">
                      <span>Model: <strong>{formatDisplayModelId(apiResult.modelId)}</strong></span>
                      <span>Inference: <strong>{apiResult.timings.inferenceMs} ms</strong></span>
                      <span>Cache: <strong>{apiResult.timings.cacheHit ? "warm/disk hit" : "fresh download"}</strong></span>
                      <span>Device: <strong>{apiResult.timings.device}</strong></span>
                    </div>
                  )}

                  {apiResult.diagnosisDisclaimer && (
                    <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                      {apiResult.diagnosisDisclaimer}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outline" size="sm" className="rounded-full" asChild>
                      <Link href={`/assistant?q=${encodeURIComponent(geminiPrompt)}`}>
                        <MessageCircle className="h-3.5 w-3.5" />
                        {isTe ? "జెమినితో వివరణ పొందండి" : "Ask Gemini to Explain"}
                      </Link>
                    </Button>
                    {selectedFarm && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="rounded-full"
                        disabled={followUpScheduled}
                        onClick={async () => {
                          const due = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
                          await addActivity({
                            farmId: selectedFarm.id,
                            title: `Reinspect ${activeRoute.displayName}: ${apiResult.topLabelFormatted ?? "leaf check"}`,
                            category: "Inspection",
                            dueDate: due,
                            status: "Scheduled",
                            priority: apiResult.isUncertain ? "Medium" : "High",
                          });
                          setFollowUpScheduled(true);
                        }}
                      >
                        <ClipboardCheck className="h-3.5 w-3.5" />
                        {followUpScheduled
                          ? isTe ? "రిమైండర్ జతచేయబడింది" : "Follow-up Scheduled (+3d)"
                          : isTe ? "3 రోజుల్లో మళ్లీ పరీక్షించు" : "Schedule Reinspection (+3d)"}
                      </Button>
                    )}
                  </div>
                </div>
              ) : apiResult.error ? (
                <div className="space-y-2.5">
                  <DataNotice
                    tone="warning"
                    title={
                      phase === "unsuitable"
                        ? isTe ? "ఫోటో సరిపోదు:" : "Image unsuitable:"
                        : isTe ? "విశ్లేషణ తాత్కాలికంగా అందుబాటులో లేదు:" : "Classifier temporarily unavailable:"
                    }
                  >
                    {apiResult.error}{" "}
                    {noteSavedForCurrent
                      ? isTe
                        ? "మీ గమనిక సురక్షితంగా భద్రపరచబడింది."
                        : "Your note was still saved safely locally."
                      : ""}
                  </DataNotice>
                  {canRetry && (
                    <p className="text-[11px] text-muted-foreground">
                      {isTe
                        ? "మీరు మళ్లీ ఫోటో అప్‌లోడ్ చేయాల్సిన అవసరం లేదు — 'మళ్లీ ప్రయత్నించండి' నొక్కండి."
                        : "No need to re-upload your photo — click Retry Analysis above."}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="font-bold text-foreground">
                    {isTe ? "లక్షణాల గమనిక భద్రపరచబడింది" : "Symptom note logged safely"}
                  </div>
                  <p className="text-muted-foreground">{isTe ? apiResult.messageTe : apiResult.messageEn}</p>
                  <ul className="list-disc pl-4 space-y-0.5 text-muted-foreground">
                    {(isTe ? apiResult.recommendedStepsTe : apiResult.recommendedStepsEn)?.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </form>

        <div className="lg:col-span-5 space-y-4">
          {/* Active routed model card */}
          <div className="rounded-3xl border border-border bg-card p-5 space-y-3">
            <h2 className="text-base font-bold flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-earth-700" />
              {isTe ? "ఎంచుకున్న పంట మోడల్ వివరాలు" : "Selected Crop Model Status"}
            </h2>
            <div className="text-xs text-muted-foreground space-y-1.5">
              <div className="flex justify-between gap-2">
                <span>{isTe ? "పంట" : "Crop"}</span>
                <strong className="text-foreground text-right">{isTe ? activeRoute.displayNameTe : activeRoute.displayName}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span>{isTe ? "కవరేజ్" : "Coverage"}</span>
                <strong className="text-foreground">{selectedBadge.label}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span>{isTe ? "స్థితి" : "Cache / State"}</span>
                <strong className="text-foreground text-right">{modelCacheLabel}</strong>
              </div>
              {effectiveModelSpec ? (
                <>
                  <div className="flex justify-between gap-2">
                    <span>Model</span>
                    <strong className="text-foreground text-right break-all">{formatDisplayModelId(effectiveModelSpec.modelId)}</strong>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>License</span>
                    <strong className="text-foreground text-right">{effectiveModelSpec.license}</strong>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Classes</span>
                    <strong className="text-foreground">
                      {effectiveModelSpec.classes.length}
                      {effectiveModelSpec.hasHealthyClass ? " (incl. Healthy)" : " (no Healthy)"}
                    </strong>
                  </div>
                  <div className="pt-1 text-[11px] leading-relaxed border-t border-border/60">
                    <strong>Dataset & Evidence:</strong> {effectiveModelSpec.validationEvidence}
                  </div>
                </>
              ) : (
                <div className="pt-1 text-[11px] leading-relaxed border-t border-border/60">
                  {activeRoute.futureDataNeeded
                    ? `Needed to enable: ${activeRoute.futureDataNeeded}`
                    : "No verified pretrained model available yet."}
                </div>
              )}
            </div>
          </div>

          {/* Complete 28-crop coverage registry */}
          <div className="rounded-3xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Database className="h-4 w-4 text-forest-700" />
                {isTe ? `పంట కవరేజ్ (${STATIC_SUMMARY.total})` : `Coverage Matrix (${STATIC_SUMMARY.total})`}
              </h2>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {STATIC_SUMMARY.supported} / {STATIC_SUMMARY.partial} / {STATIC_SUMMARY.not_yet_supported}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: isTe ? `అన్నీ (${STATIC_SUMMARY.total})` : `All (${STATIC_SUMMARY.total})` },
                  { id: "supported", label: isTe ? `మద్దతు (${STATIC_SUMMARY.supported})` : `Supported (${STATIC_SUMMARY.supported})` },
                  { id: "partial", label: isTe ? `పాక్షికం (${STATIC_SUMMARY.partial})` : `Partial (${STATIC_SUMMARY.partial})` },
                  { id: "not_yet_supported", label: isTe ? `త్వరలో (${STATIC_SUMMARY.not_yet_supported})` : `Soon (${STATIC_SUMMARY.not_yet_supported})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCoverageFilter(tab.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                    coverageFilter === tab.id
                      ? "bg-forest-700 text-white border-forest-700"
                      : "bg-background text-muted-foreground border-border hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
              {filteredRegistry.map((crop) => {
                const badge = statusBadgeForCoverage(crop.coverageStatus);
                const cached = crop.primaryModelId
                  ? workerStatus?.cachedModels?.[crop.primaryModelId]?.cachePresent
                  : false;
                const active = crop.cropId === selectedCropId;
                return (
                  <button
                    key={crop.cropId}
                    type="button"
                    onClick={() => handleCropChange(crop.cropId)}
                    className={`w-full text-left rounded-xl border px-3 py-2 text-xs transition-colors flex items-center justify-between gap-2 ${
                      active
                        ? "border-forest-700 bg-forest-50/70"
                        : "border-border/70 bg-background hover:bg-muted/40"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-foreground truncate">
                        {isTe ? `${crop.displayNameTe} (${crop.displayName})` : crop.displayName}
                      </div>
                      <div className="text-[10px] text-muted-foreground truncate">
                        {crop.primaryModelId
                          ? `${formatDisplayModelId(crop.primaryModelId)}${cached ? (isTe ? " · సేవ్ ఉంది" : " · cached") : ""}`
                          : isTe ? "లక్షణాల మార్గదర్శకం మాత్రమే" : "Symptom guidance only"}
                      </div>
                    </div>
                    <Badge variant={badge.variant} className="shrink-0 text-[10px]">
                      {badge.label}
                    </Badge>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Saved local notes */}
          <div className="rounded-3xl border border-border bg-card p-5 space-y-3">
            <h2 className="text-base font-bold">
              {isTe ? `పాత గమనికలు (${logs.length})` : `Saved Notes (${logs.length})`}
            </h2>
            {logs.length === 0 ? (
              <p className="text-sm text-muted-foreground">{isTe ? "ఇంకా గమనికలు లేవు." : "No notes saved yet."}</p>
            ) : (
              <div className="space-y-2.5 max-h-[240px] overflow-y-auto">
                {logs.map((l) => (
                  <div key={l.id} className="rounded-2xl border border-border/80 bg-background p-3 text-xs space-y-1">
                    <div className="flex justify-between font-bold">
                      <span>{l.cropName}</span>
                      <span className="text-muted-foreground">{formatDateShort(l.uploadedAt)}</span>
                    </div>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {l.symptomsSelected.map((s) => (
                        <Badge key={s} variant="secondary">{s}</Badge>
                      ))}
                    </div>
                    {l.notes && <p className="text-muted-foreground pt-1">{l.notes}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
