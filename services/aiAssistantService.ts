import { STORAGE_KEYS } from "@/lib/constants";
import { generateId } from "@/lib/utils";
import {
  AppLanguage,
  AssistantMessage,
  CropRecommendationRecord,
  Farm,
  FarmActivity,
  LastSimulationSummary,
  SoilTestRecord,
  WeatherSnapshot,
} from "@/types";
import { readStorage, resolveAsync, writeStorage } from "./storage";

export const aiAssistantService = {
  async listMessages(): Promise<AssistantMessage[]> {
    return resolveAsync(readStorage<AssistantMessage[]>(STORAGE_KEYS.ASSISTANT_MESSAGES, []));
  },

  async saveCropRecommendation(record: CropRecommendationRecord): Promise<void> {
    writeStorage(STORAGE_KEYS.LAST_CROP_RECOMMENDATION, record);
    await resolveAsync(null);
  },

  async getLastCropRecommendation(farmId?: string | null): Promise<CropRecommendationRecord | null> {
    const rec = readStorage<CropRecommendationRecord | null>(
      STORAGE_KEYS.LAST_CROP_RECOMMENDATION,
      null
    );
    if (!rec) return resolveAsync(null);
    if (farmId && rec.farmId && rec.farmId !== farmId) return resolveAsync(null);
    return resolveAsync(rec);
  },

  async clearLastCropRecommendation(): Promise<void> {
    writeStorage(STORAGE_KEYS.LAST_CROP_RECOMMENDATION, null);
    await resolveAsync(null);
  },

  async sendMessage(
    prompt: string,
    farm: Farm | null,
    lang: AppLanguage = "en",
    context?: {
      weather?: WeatherSnapshot | null;
      soilTest?: SoilTestRecord | null;
      tasks?: FarmActivity[];
      financeSummary?: { income: number; expense: number };
      history?: AssistantMessage[];
      lastRecommendation?: CropRecommendationRecord | null;
      lastSimulation?: LastSimulationSummary | null;
    }
  ): Promise<AssistantMessage[]> {
    const existing = readStorage<AssistantMessage[]>(STORAGE_KEYS.ASSISTANT_MESSAGES, []);
    const now = new Date().toISOString();

    const userMsg: AssistantMessage = {
      id: generateId("msg"),
      role: "user",
      content: prompt.trim(),
      timestamp: now,
    };

    const historyPayload = (context?.history ?? existing)
      .filter((m) => m.role === "user" || m.role === "assistant")
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

    let replyContent =
      lang === "te"
        ? "సేవ తాత్కాలికంగా అందుబాటులో లేదు. దయచేసి కొద్దిసేపటి తర్వాత ప్రయత్నించండి."
        : "Advisory service is temporarily unavailable. Please try again shortly.";
    let agentsConsulted: AssistantMessage["agentsConsulted"] = [];
    let uncertaintyNote: string | undefined;
    let provenanceSource: string | undefined;
    let providerUsed: AssistantMessage["providerUsed"] = "deterministic_agents";
    let modelUsed: string | undefined;

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          language: lang,
          farm,
          weather: context?.weather ?? null,
          soilTest: context?.soilTest ?? null,
          tasks: context?.tasks ?? [],
          financeSummary: context?.financeSummary,
          history: historyPayload,
          lastRecommendation: context?.lastRecommendation ?? null,
          lastSimulation: context?.lastSimulation ?? null,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        replyContent = data.reply ?? replyContent;
        agentsConsulted = data.agentsConsulted ?? [];
        uncertaintyNote = data.uncertaintyNote;
        provenanceSource = data.provenance?.source;
        providerUsed = data.providerUsed === "gemini" ? "gemini" : "deterministic_agents";
        modelUsed = typeof data.modelUsed === "string" ? data.modelUsed : undefined;
      }
    } catch {
      // Keep graceful offline message
    }

    const replyMsg: AssistantMessage = {
      id: generateId("msg"),
      role: "assistant",
      content: replyContent,
      timestamp: new Date(Date.now() + 100).toISOString(),
      isDemoResponse: providerUsed !== "gemini",
      providerUsed,
      modelUsed,
      farmContextSummary: farm ? `${farm.name} · ${farm.primaryCrop ?? "No crop"}` : undefined,
      agentsConsulted,
      uncertaintyNote,
      provenanceSource,
    };

    const next = [...existing, userMsg, replyMsg].slice(-40);
    writeStorage(STORAGE_KEYS.ASSISTANT_MESSAGES, next);
    return resolveAsync(next);
  },

  async clearHistory(): Promise<AssistantMessage[]> {
    writeStorage(STORAGE_KEYS.ASSISTANT_MESSAGES, []);
    return resolveAsync([]);
  },
};
