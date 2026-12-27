"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Mic, MicOff, Send, Sparkles, Trash2, Volume2, VolumeX } from "lucide-react";
import { DataNotice } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAsyncData, useFarmContext, useVoice } from "@/hooks";
import { getCopy, localizeCropName } from "@/lib/i18n";
import { aiAssistantService, financeService, referenceDataService, simulationService, soilService } from "@/services";

const PROMPTS_EN = [
  "Does my crop need water today?",
  "How do I check yellow leaves?",
  "Is rain expected soon?",
  "What tasks are due on my farm?",
];

const PROMPTS_TE = [
  "ఈరోజు నా పంటకు నీరు అవసరమా?",
  "పసుపు ఆకులను ఎలా పరిశీలించాలి?",
  "త్వరలో వర్షం పడే అవకాశం ఉందా?",
  "నా పొలంలో ఏ పనులు మిగిలి ఉన్నాయి?",
];

export function AssistantModule() {
  const { selectedFarm, activities, language } = useFarmContext();
  const copy = getCopy(language);
  const voice = useVoice(language);
  const chatState = useAsyncData(() => aiAssistantService.listMessages(), []);
  const recState = useAsyncData(
    () => aiAssistantService.getLastCropRecommendation(selectedFarm?.id ?? null),
    [selectedFarm?.id]
  );
  const simState = useAsyncData(
    () => simulationService.getLastSimulation(selectedFarm?.id ?? null),
    [selectedFarm?.id]
  );

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search).get("q");
    if (q && q.trim()) setDraft(q.trim());
  }, []);

  const messages = chatState.data ?? [];
  const activeRec = recState.data ?? null;
  const activeSim = simState.data ?? null;
  const recPrompts = activeRec
    ? language === "te"
      ? [
          `${localizeCropName(activeRec.recommendations[0]?.crop, language)} ఎందుకు సూచించబడింది?`,
          `రెండవ పంట (${localizeCropName(activeRec.recommendations[1]?.crop, language)}) ఎంచుకుంటే?`,
          "నా నీటి లభ్యతకు ఈ పంట సరిపోతుందా?",
          "ఈ పంటలో ప్రధాన ప్రమాదాలు ఏమిటి?",
        ]
      : [
          `Why was ${activeRec.recommendations[0]?.crop} recommended?`,
          `What if I choose ${activeRec.recommendations[1]?.crop ?? "the second crop"} instead?`,
          "Is this crop suitable with my available water?",
          "What are the main risks and missing checks?",
        ]
    : null;
  const prompts = recPrompts ?? (language === "te" ? PROMPTS_TE : PROMPTS_EN);
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const isLiveGemini = lastAssistant?.providerUsed === "gemini";

  async function sendText(text: string) {
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const [weather, soilTests, ledger] = await Promise.all([
        selectedFarm
          ? referenceDataService.getWeatherSnapshot(
              `${selectedFarm.district}, ${selectedFarm.state}`,
              selectedFarm.center
            )
          : Promise.resolve(null),
        selectedFarm ? soilService.listSoilTests(selectedFarm.id) : Promise.resolve([]),
        selectedFarm ? financeService.listEntries(selectedFarm.id) : Promise.resolve([]),
      ]);
      const income = ledger.filter((e) => e.type === "revenue").reduce((s, e) => s + e.amountInr, 0);
      const expense = ledger.filter((e) => e.type === "expense").reduce((s, e) => s + e.amountInr, 0);
      const farmTasks = activities.filter((a) => !selectedFarm || a.farmId === selectedFarm.id);

      const next = await aiAssistantService.sendMessage(text, selectedFarm, language, {
        weather,
        soilTest: soilTests[0] ?? null,
        tasks: farmTasks,
        financeSummary: { income, expense },
        history: messages,
        lastRecommendation: activeRec,
        lastSimulation: activeSim,
      });
      chatState.setData(next);
      setDraft("");
    } finally {
      setSending(false);
    }
  }

  function handleMic() {
    voice.startListening((transcript) => {
      setDraft(transcript);
      void sendText(transcript);
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{copy.nav.advice}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {selectedFarm
              ? `${selectedFarm.name} · ${localizeCropName(selectedFarm.primaryCrop, language)}`
              : copy.tagline}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={isLiveGemini ? "success" : "secondary"}>
            <Sparkles className="h-3 w-3" />
            {isLiveGemini
              ? `Gemini · ${lastAssistant?.modelUsed ?? "Flash"}`
              : "Gemini + Farm Agents"}
          </Badge>
          {messages.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={async () => chatState.setData(await aiAssistantService.clearHistory())}
            >
              <Trash2 className="h-4 w-4" />
              {language === "te" ? "చెరిపేయి" : "Clear"}
            </Button>
          )}
        </div>
      </div>

      <DataNotice tone="info">
        {language === "te"
          ? "మీ పొలం, వాతావరణం, నీటి లెక్కలు మరియు మట్టి వివరాల ఆధారంగా Google Gemini సహాయకుడు సమాధానం ఇస్తాడు. ముఖ్యమైన నిర్ణయాల ముందు స్థానిక వ్యవసాయ అధికారిని సంప్రదించండి."
          : "Powered server-side by Google Gemini grounded in AgriSphere's farm agents (weather, FAO-56 water balance, soil, tasks & ledger). Safely falls back to deterministic guidance if offline or rate-limited."}
      </DataNotice>

      {voice.voiceMessage && (
        <DataNotice tone="warning">{voice.voiceMessage}</DataNotice>
      )}

      {(activeRec || activeSim) && (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50/85 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="space-y-0.5">
            <div className="font-bold text-emerald-950 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
              {language === "te"
                ? "యాక్టివ్ సందర్భం జతచేయబడింది"
                : activeRec && activeSim
                ? "Active Recommendation + Simulation Context Attached"
                : activeRec
                ? "Active Crop Recommendation Context Attached"
                : "Active What-If Simulation Context Attached"}
            </div>
            {activeRec && (
              <div className="text-emerald-900/80">
                ML: {activeRec.recommendations
                  .map((r, i) => `#${i + 1} ${localizeCropName(r.crop, language)} (${r.scorePct}%)`)
                  .join(" · ")}
              </div>
            )}
            {activeSim && (
              <div className="text-emerald-900/80">
                Sim: {localizeCropName(activeSim.baselineCrop, language)} vs {localizeCropName(activeSim.alternativeCrop, language)} ({activeSim.horizonDays}d) · Water diff {activeSim.waterSavedLiters.toLocaleString("en-IN")} L
              </div>
            )}
          </div>
          {activeRec && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-xs text-emerald-900 hover:bg-emerald-100 rounded-full"
              onClick={async () => {
                await aiAssistantService.clearLastCropRecommendation();
                recState.setData(null);
              }}
            >
              {language === "te" ? "సందర్భాన్ని తొలగించు" : "Detach ML context"}
            </Button>
          )}
        </div>
      )}

      {/* Big Friendly Microphone CTA */}
      <div className="rounded-3xl border border-forest-200 bg-forest-50/70 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="text-center sm:text-left">
          <h2 className="text-base font-bold text-forest-950">
            {language === "te" ? "మీ ప్రశ్నను మాట్లాడి అడగండి" : "Ask your question using your voice"}
          </h2>
          <p className="text-xs text-forest-800/80 mt-0.5">
            {voice.canListen
              ? language === "te"
                ? "మైక్ బటన్ నొక్కి తెలుగులో లేదా ఇంగ్లీష్‌లో మాట్లాడండి."
                : "Tap the microphone and speak naturally, or type below."
              : copy.common.micUnavailable}
          </p>
        </div>
        <Button
          type="button"
          size="lg"
          onClick={handleMic}
          disabled={sending}
          className={`rounded-full h-14 px-7 font-bold shadow-md transition-all ${
            voice.isListening ? "bg-red-600 hover:bg-red-700 text-white animate-pulse" : ""
          }`}
        >
          {voice.isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          {voice.isListening ? copy.common.listening : copy.common.askByVoice}
        </Button>
      </div>

      {/* Suggested quick taps */}
      <div className="flex flex-wrap gap-2">
        {prompts.map((p) => (
          <button
            key={p}
            type="button"
            disabled={sending}
            onClick={() => void sendText(p)}
            className="rounded-full border border-border bg-card hover:bg-sage-100 hover:border-sage-300 px-4 py-2 text-xs sm:text-sm font-medium text-foreground transition disabled:opacity-50"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Conversation box */}
      <div className="rounded-3xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-4">
        <div className="space-y-3 min-h-[220px] max-h-[440px] overflow-y-auto pr-1">
          {messages.length === 0 && !sending ? (
            <div className="text-center py-10 text-sm text-muted-foreground">
              {language === "te"
                ? "పైన ఉన్న ప్రశ్నల్లో ఒకదాన్ని నొక్కండి లేదా కింద మీ ప్రశ్నను రాయండి."
                : "Tap a suggested question above, speak with the mic, or ask a follow-up about your farm."}
            </div>
          ) : (
            <>
              {messages.map((msg) => {
                const isPlaying = voice.speakingId === msg.id && voice.isSpeaking;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                        msg.role === "user"
                          ? "bg-forest-700 text-white"
                          : "bg-sage-50 border border-sage-200 text-foreground"
                      }`}
                    >
                      {msg.role === "assistant" && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {msg.providerUsed === "gemini" ? (
                            <Badge variant="success" className="text-[10px]">
                              <Sparkles className="h-2.5 w-2.5" />
                              Gemini{msg.modelUsed ? ` · ${msg.modelUsed}` : ""}
                            </Badge>
                          ) : (
                            <Badge variant="warning" className="text-[10px]">
                              {language === "te" ? "స్థానిక సలహా" : "Local fallback"}
                            </Badge>
                          )}
                        </div>
                      )}
                      <p className="whitespace-pre-line">{msg.content}</p>
                      {msg.agentsConsulted && msg.agentsConsulted.some((a) => a.status === "used") && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {msg.agentsConsulted
                            .filter((a) => a.status === "used")
                            .map((a) => (
                              <span
                                key={a.agent}
                                title={a.summary}
                                className="rounded-full border border-forest-200 bg-card px-2 py-0.5 text-[10px] font-medium text-forest-800"
                              >
                                {a.agent}
                              </span>
                            ))}
                        </div>
                      )}
                      {msg.uncertaintyNote && (
                        <p className="text-[10px] opacity-75 italic">{msg.uncertaintyNote}</p>
                      )}
                      {msg.role === "assistant" && (
                        <button
                          type="button"
                          onClick={() => voice.speak(msg.content, msg.id)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-sage-300 bg-card px-3 py-1 text-xs font-semibold text-forest-900 hover:bg-forest-50"
                        >
                          {isPlaying ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                          {isPlaying ? copy.common.stop : copy.common.listen}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl bg-sage-50 border border-sage-200 px-4 py-3 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin text-forest-700" />
                    {language === "te" ? "ఆలోచిస్తున్నాము..." : "Checking your farm context..."}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendText(draft);
          }}
          className="flex items-end gap-2 pt-3 border-t border-border/80"
        >
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void sendText(draft);
              }
            }}
            rows={2}
            disabled={sending}
            placeholder={language === "te" ? "ఇక్కడ మీ ప్రశ్న టైప్ చేయండి..." : "Type your question or follow-up here..."}
            className="rounded-2xl text-sm"
          />
          <Button type="submit" size="lg" className="rounded-full h-12 px-5 shrink-0" disabled={!draft.trim() || sending}>
            {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
          </Button>
        </form>
      </div>
    </div>
  );
}
