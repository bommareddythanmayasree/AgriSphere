import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { DISEASE_REGISTRY, getCoverageSummary } from "@/lib/ml/diseaseRegistry";

const PROTOCOL_PREFIX = "__AGRI_JSON__:";

export const DEFAULT_MODEL_ID = "wambugu71/crop_leaf_diseases_vit";
export const MAX_IMAGE_BYTES = Number(process.env.DISEASE_MAX_IMAGE_BYTES || 10 * 1024 * 1024);
export const INIT_TIMEOUT_MS = Number(process.env.DISEASE_INIT_TIMEOUT_MS || 180_000);
export const MODEL_DOWNLOAD_TIMEOUT_MS = Number(process.env.DISEASE_MODEL_DOWNLOAD_TIMEOUT_MS || 240_000);
export const INFER_TIMEOUT_MS = Number(process.env.DISEASE_INFER_TIMEOUT_MS || 30_000);

export const SUPPORTED_CLASSES = DISEASE_REGISTRY.models[DEFAULT_MODEL_ID]?.classes ?? [];

export type WorkerState = "uninitialized" | "initializing" | "ready" | "error";
export type WorkerStage =
  | "idle"
  | "starting_python"
  | "downloading"
  | "loading"
  | "ready"
  | "evicted"
  | "error";

export type DiseaseErrorCode =
  | "oversized_image"
  | "invalid_image"
  | "model_download_failed"
  | "model_load_failed"
  | "init_timeout"
  | "inference_timeout"
  | "classifier_unavailable";

export class DiseaseClassifierError extends Error {
  code: DiseaseErrorCode;
  httpStatus: number;

  constructor(code: DiseaseErrorCode, message: string, httpStatus = 503) {
    super(message);
    this.name = "DiseaseClassifierError";
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export interface WorkerTimings {
  importMs?: number;
  downloadMs?: number;
  loadMs?: number;
  lastInferenceMs?: number;
  cacheHit?: boolean;
  device?: string;
  weightsBytes?: number;
}

export interface CachedModelInfo {
  modelId: string;
  cachePresent: boolean;
  weightsBytes: number;
  loadedInMemory: boolean;
}

export interface WorkerStatusSnapshot {
  state: WorkerState;
  stage: WorkerStage;
  activeModelId: string | null;
  loadedModels: string[];
  modelId: string;
  cachePresent: boolean;
  cacheDir: string;
  cacheWeightsBytes: number;
  registeredModels: number;
  coverageSummary: ReturnType<typeof getCoverageSummary>;
  cachedModels: Record<string, CachedModelInfo>;
  supportedClasses: string[];
  numClasses: number;
  lastError: { code: string; message: string; at: string } | null;
  timings: WorkerTimings;
  initStartedAt: string | null;
  readyAt: string | null;
  busy: boolean;
  queuedRequests: number;
}

interface PendingRequest {
  id: number;
  resolve: (value: Record<string, unknown>) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface SingletonManager {
  proc: ChildProcessWithoutNullStreams | null;
  stdoutBuffer: string;
  stderrTail: string[];
  state: WorkerState;
  stage: WorkerStage;
  activeModelId: string | null;
  loadedModels: string[];
  initPromise: Promise<void> | null;
  initStartedAt: string | null;
  readyAt: string | null;
  lastError: { code: string; message: string; at: string } | null;
  timings: WorkerTimings;
  nextReqId: number;
  pending: Map<number, PendingRequest>;
  queue: Promise<unknown>;
  queuedRequests: number;
  cacheDir: string;
}

declare global {
  // eslint-disable-next-line no-var
  var __agriDiseaseWorker: SingletonManager | undefined;
}

function getConfiguredCacheDir(): string {
  return process.env.DISEASE_CACHE_DIR?.trim()
    ? path.resolve(process.env.DISEASE_CACHE_DIR.trim())
    : path.join(process.cwd(), "ml", "hf_cache");
}

function getManager(): SingletonManager {
  const cacheDir = getConfiguredCacheDir();

  if (!globalThis.__agriDiseaseWorker) {
    globalThis.__agriDiseaseWorker = {
      proc: null,
      stdoutBuffer: "",
      stderrTail: [],
      state: "uninitialized",
      stage: "idle",
      activeModelId: null,
      loadedModels: [],
      initPromise: null,
      initStartedAt: null,
      readyAt: null,
      lastError: null,
      timings: {},
      nextReqId: 1,
      pending: new Map(),
      queue: Promise.resolve(),
      queuedRequests: 0,
      cacheDir,
    };
  }

  return globalThis.__agriDiseaseWorker;
}

export function inspectLocalCache(
  cacheDir: string,
  modelId: string
): { present: boolean; weightsBytes: number } {
  try {
    const spec = DISEASE_REGISTRY.models[modelId];
    const required = spec?.requiredFiles ?? ["config.json", "model.safetensors"];
    const minBytes = spec?.minWeightBytes ?? 1_000_000;
    const repoFolder = `models--${modelId.replace(/\//g, "--")}`;
    const snapshotsDir = path.join(cacheDir, "hub", repoFolder, "snapshots");
    if (!fs.existsSync(snapshotsDir)) {
      return { present: false, weightsBytes: 0 };
    }
    const entries = fs.readdirSync(snapshotsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const snapPath = path.join(snapshotsDir, entry.name);
      const allExist = required.every((f) => fs.existsSync(path.join(snapPath, f)));
      if (!allExist) continue;
      const weightsFile = spec?.weightsFile ?? "model.safetensors";
      const weightsPath = path.join(snapPath, weightsFile);
      if (!fs.existsSync(weightsPath)) continue;
      const size = fs.statSync(weightsPath).size;
      if (size >= minBytes) {
        return { present: true, weightsBytes: size };
      }
    }
    return { present: false, weightsBytes: 0 };
  } catch {
    return { present: false, weightsBytes: 0 };
  }
}

export function getDiseaseWorkerStatus(focusModelId?: string | null): WorkerStatusSnapshot {
  const mgr = getManager();
  const cacheDir = getConfiguredCacheDir();
  const cachedModels: Record<string, CachedModelInfo> = {};

  for (const modelId of Object.keys(DISEASE_REGISTRY.models)) {
    const info = inspectLocalCache(cacheDir, modelId);
    cachedModels[modelId] = {
      modelId,
      cachePresent: info.present,
      weightsBytes: info.weightsBytes,
      loadedInMemory: mgr.loadedModels.includes(modelId),
    };
  }

  const targetModel = focusModelId && DISEASE_REGISTRY.models[focusModelId]
    ? focusModelId
    : mgr.activeModelId && DISEASE_REGISTRY.models[mgr.activeModelId]
    ? mgr.activeModelId
    : DEFAULT_MODEL_ID;
  const targetCache = cachedModels[targetModel] ?? {
    modelId: targetModel,
    cachePresent: false,
    weightsBytes: 0,
    loadedInMemory: false,
  };
  const targetSpec = DISEASE_REGISTRY.models[targetModel];

  return {
    state: mgr.state,
    stage: mgr.stage,
    activeModelId: mgr.activeModelId,
    loadedModels: [...mgr.loadedModels],
    modelId: targetModel,
    cachePresent: targetCache.cachePresent,
    cacheDir,
    cacheWeightsBytes: targetCache.weightsBytes,
    registeredModels: Object.keys(DISEASE_REGISTRY.models).length,
    coverageSummary: getCoverageSummary(),
    cachedModels,
    supportedClasses: targetSpec?.classes ?? SUPPORTED_CLASSES,
    numClasses: targetSpec?.classes.length ?? SUPPORTED_CLASSES.length,
    lastError: mgr.lastError,
    timings: { ...mgr.timings },
    initStartedAt: mgr.initStartedAt,
    readyAt: mgr.readyAt,
    busy: mgr.queuedRequests > 0 || mgr.pending.size > 0,
    queuedRequests: mgr.queuedRequests,
  };
}

function rejectAllPending(mgr: SingletonManager, err: Error) {
  for (const [, pending] of mgr.pending) {
    clearTimeout(pending.timer);
    pending.reject(err);
  }
  mgr.pending.clear();
}

export function resetDiseaseWorker(reason?: string) {
  const mgr = getManager();
  const proc = mgr.proc;
  mgr.proc = null;
  mgr.stdoutBuffer = "";
  mgr.initPromise = null;
  mgr.loadedModels = [];
  mgr.activeModelId = null;
  if (proc) {
    try {
      proc.kill();
    } catch {
      // Ignore kill errors if already exited.
    }
  }
  rejectAllPending(
    mgr,
    new DiseaseClassifierError(
      "classifier_unavailable",
      reason || "Disease classifier worker restarted.",
      503
    )
  );
  if (mgr.state !== "error") {
    mgr.state = "uninitialized";
    mgr.stage = "idle";
  }
}

function mapErrorCode(code: string | undefined): { code: DiseaseErrorCode; httpStatus: number } {
  switch (code) {
    case "invalid_image":
      return { code: "invalid_image", httpStatus: 400 };
    case "oversized_image":
      return { code: "oversized_image", httpStatus: 413 };
    case "model_download_failed":
      return { code: "model_download_failed", httpStatus: 503 };
    case "model_load_failed":
      return { code: "model_load_failed", httpStatus: 503 };
    case "init_timeout":
      return { code: "init_timeout", httpStatus: 504 };
    case "inference_timeout":
      return { code: "inference_timeout", httpStatus: 504 };
    default:
      return { code: "classifier_unavailable", httpStatus: 503 };
  }
}

function ensureWorkerReady(): Promise<void> {
  const mgr = getManager();
  const currentCacheDir = getConfiguredCacheDir();

  if (mgr.proc && mgr.cacheDir !== currentCacheDir) {
    resetDiseaseWorker("Cache directory configuration changed.");
  }

  if (mgr.state === "ready" && mgr.proc && !mgr.proc.killed) {
    return Promise.resolve();
  }

  if (mgr.initPromise) {
    return mgr.initPromise;
  }

  mgr.cacheDir = currentCacheDir;
  mgr.state = "initializing";
  mgr.stage = "starting_python";
  mgr.initStartedAt = new Date().toISOString();
  mgr.readyAt = null;
  mgr.lastError = null;
  mgr.stderrTail = [];
  mgr.stdoutBuffer = "";

  const workerScript = path.join(process.cwd(), "ml", "disease_worker.py");
  const initTimeoutMs = Number(process.env.DISEASE_INIT_TIMEOUT_MS || INIT_TIMEOUT_MS);
  const pythonBin = process.env.PYTHON_BIN?.trim() || "python";

  mgr.initPromise = new Promise<void>((resolve, reject) => {
    let settled = false;

    const failInit = (code: DiseaseErrorCode, message: string, httpStatus = 503) => {
      if (settled) return;
      settled = true;
      clearTimeout(initTimer);
      mgr.state = "error";
      mgr.stage = "error";
      mgr.lastError = { code, message, at: new Date().toISOString() };
      mgr.initPromise = null;
      const proc = mgr.proc;
      mgr.proc = null;
      if (proc) {
        try {
          proc.kill();
        } catch {
          // ignore
        }
      }
      reject(new DiseaseClassifierError(code, message, httpStatus));
    };

    const initTimer = setTimeout(() => {
      failInit(
        "init_timeout",
        `Analysis engine initialization timed out after ${Math.round(initTimeoutMs / 1000)}s. Please retry.`,
        504
      );
    }, initTimeoutMs);

    let proc: ChildProcessWithoutNullStreams;
    try {
      proc = spawn(pythonBin, ["-u", workerScript], {
        cwd: process.cwd(),
        env: {
          ...process.env,
          PYTHONUNBUFFERED: "1",
          DISEASE_CACHE_DIR: currentCacheDir,
        },
        stdio: ["pipe", "pipe", "pipe"],
      });
    } catch (err) {
      failInit(
        "classifier_unavailable",
        err instanceof Error ? `Failed to start Python classifier: ${err.message}` : "Failed to start Python classifier.",
        503
      );
      return;
    }

    mgr.proc = proc;

    proc.stderr.on("data", (chunk) => {
      const text = chunk.toString().trim();
      if (!text) return;
      mgr.stderrTail.push(text.slice(0, 240));
      if (mgr.stderrTail.length > 8) mgr.stderrTail.shift();
    });

    proc.on("error", (err) => {
      failInit("classifier_unavailable", `Python worker error: ${err.message}`, 503);
    });

    proc.stdout.on("data", (chunk) => {
      mgr.stdoutBuffer += chunk.toString();
      let newlineIdx = mgr.stdoutBuffer.indexOf("\n");
      while (newlineIdx !== -1) {
        const line = mgr.stdoutBuffer.slice(0, newlineIdx).trim();
        mgr.stdoutBuffer = mgr.stdoutBuffer.slice(newlineIdx + 1);
        newlineIdx = mgr.stdoutBuffer.indexOf("\n");

        if (!line.startsWith(PROTOCOL_PREFIX)) continue;

        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(line.slice(PROTOCOL_PREFIX.length)) as Record<string, unknown>;
        } catch {
          continue;
        }

        if (msg.event === "status") {
          const stage = String(msg.stage || "starting_python") as WorkerStage;
          mgr.stage = stage;
          if (typeof msg.modelId === "string") mgr.activeModelId = msg.modelId;
          if (Array.isArray(msg.loadedModels)) {
            mgr.loadedModels = msg.loadedModels.map(String);
          }
          if (typeof msg.importMs === "number") mgr.timings.importMs = msg.importMs;
          if (typeof msg.downloadMs === "number") mgr.timings.downloadMs = msg.downloadMs;
          if (typeof msg.loadMs === "number") mgr.timings.loadMs = msg.loadMs;
          if (typeof msg.cacheHit === "boolean") mgr.timings.cacheHit = msg.cacheHit;
          if (typeof msg.device === "string") mgr.timings.device = msg.device;
          if (typeof msg.weightsBytes === "number") mgr.timings.weightsBytes = msg.weightsBytes;

          if (stage === "ready" && !settled) {
            settled = true;
            clearTimeout(initTimer);
            mgr.state = "ready";
            mgr.stage = "ready";
            mgr.readyAt = new Date().toISOString();
            mgr.lastError = null;
            mgr.initPromise = null;
            resolve();
          }
          continue;
        }

        if (msg.event === "init_error") {
          const mapped = mapErrorCode(String(msg.errorCode || "classifier_unavailable"));
          failInit(mapped.code, String(msg.error || "Model initialization failed."), mapped.httpStatus);
          continue;
        }

        if (typeof msg.id === "number") {
          const pending = mgr.pending.get(msg.id);
          if (!pending) continue;
          mgr.pending.delete(msg.id);
          clearTimeout(pending.timer);
          pending.resolve(msg);
        }
      }
    });

    proc.on("close", (code) => {
      const tail = mgr.stderrTail.join(" | ").slice(0, 220);
      if (!settled) {
        failInit(
          "classifier_unavailable",
          `Classifier worker exited during startup (code ${code ?? "unknown"}).${tail ? ` ${tail}` : ""}`,
          503
        );
        return;
      }

      if (mgr.proc === proc) {
        mgr.proc = null;
        mgr.state = "uninitialized";
        mgr.stage = "idle";
        mgr.loadedModels = [];
        mgr.activeModelId = null;
        mgr.initPromise = null;
        rejectAllPending(
          mgr,
          new DiseaseClassifierError(
            "classifier_unavailable",
            `Classifier worker stopped unexpectedly (code ${code ?? "unknown"}). Please retry.`,
            503
          )
        );
      }
    });
  });

  return mgr.initPromise;
}

export async function analyzeLeafImage(
  imagePath: string,
  options: { modelId: string; cropId?: string; cropName?: string }
): Promise<Record<string, unknown>> {
  const mgr = getManager();
  mgr.queuedRequests += 1;

  const runTask = async (): Promise<Record<string, unknown>> => {
    await ensureWorkerReady();

    if (!mgr.proc || mgr.proc.killed || mgr.state !== "ready") {
      throw new DiseaseClassifierError("classifier_unavailable", "Disease classifier worker is not ready.", 503);
    }

    const isAlreadyLoaded = mgr.loadedModels.includes(options.modelId);
    const timeoutMs = isAlreadyLoaded
      ? Number(process.env.DISEASE_INFER_TIMEOUT_MS || INFER_TIMEOUT_MS)
      : Number(process.env.DISEASE_MODEL_DOWNLOAD_TIMEOUT_MS || MODEL_DOWNLOAD_TIMEOUT_MS);

    const id = mgr.nextReqId++;
    const payload =
      JSON.stringify({
        id,
        cmd: "predict",
        imagePath,
        modelId: options.modelId,
        cropId: options.cropId ?? "",
        cropName: options.cropName ?? "",
      }) + "\n";

    mgr.activeModelId = options.modelId;

    const response = await new Promise<Record<string, unknown>>((resolve, reject) => {
      const timer = setTimeout(() => {
        mgr.pending.delete(id);
        resetDiseaseWorker("Inference timed out; worker restarted.");
        reject(
          new DiseaseClassifierError(
            "inference_timeout",
            isAlreadyLoaded
              ? `Leaf image analysis timed out after ${Math.round(timeoutMs / 1000)}s. Please try again.`
              : `First-time model setup timed out after ${Math.round(timeoutMs / 1000)}s. Partial downloads were cleaned safely — please retry.`,
            504
          )
        );
      }, timeoutMs);

      mgr.pending.set(id, { id, resolve, reject, timer });
      try {
        mgr.proc!.stdin.write(payload);
      } catch (err) {
        clearTimeout(timer);
        mgr.pending.delete(id);
        reject(
          new DiseaseClassifierError(
            "classifier_unavailable",
            err instanceof Error ? err.message : "Failed to send image to classifier worker.",
            503
          )
        );
      }
    });

    if (response.ok === false) {
      const mapped = mapErrorCode(String(response.errorCode || "classifier_unavailable"));
      throw new DiseaseClassifierError(
        mapped.code,
        String(response.error || "Image analysis failed."),
        mapped.httpStatus
      );
    }

    const timings = response.timings as Record<string, unknown> | undefined;
    if (timings && typeof timings.inferenceMs === "number") {
      mgr.timings.lastInferenceMs = timings.inferenceMs;
    }

    mgr.stage = "ready";
    return response;
  };

  const chained = mgr.queue.then(runTask, runTask);
  mgr.queue = chained.catch(() => {});

  try {
    return await chained;
  } finally {
    mgr.queuedRequests = Math.max(0, mgr.queuedRequests - 1);
  }
}
