import { NextRequest, NextResponse } from "next/server";
import { ChatHistoryItem, generateGeminiFarmReply } from "@/lib/agents/gemini";
import { isOffTopicRefusal, runAgriAgentOrchestrator } from "@/lib/agents/orchestrator";
import {
  AppLanguage,
  CropRecommendationRecord,
  Farm,
  FarmActivity,
  LastSimulationSummary,
  SoilTestRecord,
  WeatherSnapshot,
} from "@/types";

interface AssistantBody {
  prompt: string;
  language?: AppLanguage;
  farm?: Farm | null;
  weather?: WeatherSnapshot | null;
  soilTest?: SoilTestRecord | null;
  tasks?: FarmActivity[];
  financeSummary?: { income: number; expense: number };
  history?: ChatHistoryItem[];
  lastRecommendation?: CropRecommendationRecord | null;
  lastSimulation?: LastSimulationSummary | null;
}

function classifyFallbackReason(err: unknown): { code: string; userNoteEn: string; userNoteTe: string } {
  const status = (err as { status?: number })?.status;
  const msg = (err as { message?: string })?.message ?? "";

  if (msg === "GEMINI_API_KEY_MISSING") {
    return {
      code: "missing_key",
      userNoteEn: "Gemini API key is not configured on the server; showing deterministic agent guidance.",
      userNoteTe: "సర్వర్‌లో Gemini API కీ లేదు; సాధారణ నియమ ఆధారిత సమాధానం చూపిస్తున్నాము.",
    };
  }
  if (status === 429) {
    return {
      code: "rate_limited",
      userNoteEn: "Gemini is temporarily rate-limited; showing grounded local agent guidance instead.",
      userNoteTe: "ప్రస్తుతం అభ్యర్థనలు ఎక్కువగా ఉన్నాయి; స్థానిక ఏజెంట్ సలహా చూపిస్తున్నాము.",
    };
  }
  if (msg === "GEMINI_TIMEOUT") {
    return {
      code: "timeout",
      userNoteEn: "Gemini took too long to respond; showing grounded local agent guidance instead.",
      userNoteTe: "Gemini సమాధానం ఆలస్యమైంది; స్థానిక ఏజెంట్ సలహా చూపిస్తున్నాము.",
    };
  }
  return {
    code: "unavailable",
    userNoteEn: "Gemini is temporarily unavailable; showing grounded local agent guidance instead.",
    userNoteTe: "Gemini తాత్కాలికంగా అందుబాటులో లేదు; స్థానిక ఏజెంట్ సలహా చూపిస్తున్నాము.",
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as AssistantBody;
    if (!body?.prompt || typeof body.prompt !== "string" || !body.prompt.trim()) {
      return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
    }

    const language: AppLanguage = body.language === "te" ? "te" : "en";
    const farm = body.farm ?? null;
    const weather = body.weather ?? null;
    const soilTest = body.soilTest ?? null;
    const tasks = Array.isArray(body.tasks) ? body.tasks.slice(0, 10) : [];
    const history = Array.isArray(body.history) ? body.history.slice(-10) : [];

    // Step 1: Always run the structured specialist agents for evidence & FAO-56 math
    const agentOutput = runAgriAgentOrchestrator({
      prompt: body.prompt,
      language,
      farm,
      weather,
      soilTest,
      financeSummary: body.financeSummary,
    });

    // Step 2: Synthesize a natural, conversational, context-aware reply with Gemini
    try {
      const gemini = await generateGeminiFarmReply({
        prompt: body.prompt,
        language,
        farm,
        weather,
        soilTest,
        tasks,
        financeSummary: body.financeSummary,
        history,
        lastRecommendation: body.lastRecommendation ?? null,
        lastSimulation: body.lastSimulation ?? null,
        agentOutput,
      });

      const declinedOffTopic = isOffTopicRefusal(gemini.text);
      const agentsConsulted = declinedOffTopic
        ? agentOutput.agentsConsulted.map((a) => ({
            ...a,
            status: "skipped" as const,
            summary: "Off-topic query declined",
          }))
        : agentOutput.agentsConsulted;

      return NextResponse.json({
        reply: gemini.text,
        language,
        agentsConsulted,
        provenance: {
          origin: "model_prediction",
          source: `Google Gemini (${gemini.model}) + AgriSphere Specialist Agents`,
          timestamp: new Date().toISOString(),
        },
        uncertaintyNote: declinedOffTopic
          ? undefined
          : language === "te"
          ? "ఇది AI సహాయక సమాధానం. ముఖ్యమైన రసాయనాలు, రోగ నిర్ధారణ లేదా ఆర్థిక నిర్ణయాల ముందు స్థానిక వ్యవసాయ అధికారిని సంప్రదించండి."
          : "AI-generated explanation grounded in your farm agents. Confirm consequential chemical, disease, or financial decisions with a local agronomist.",
        providerUsed: "gemini",
        modelUsed: gemini.model,
        fallbackUsed: false,
        offTopic: declinedOffTopic,
      });
    } catch (err) {
      // Never log raw secrets or API keys — only sanitized error category
      const reason = classifyFallbackReason(err);
      return NextResponse.json({
        ...agentOutput,
        uncertaintyNote: language === "te" ? reason.userNoteTe : reason.userNoteEn,
        fallbackUsed: true,
        fallbackReason: reason.code,
      });
    }
  } catch {
    return NextResponse.json({ error: "Unable to process advisory request." }, { status: 500 });
  }
}
