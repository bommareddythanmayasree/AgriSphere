"use client";

import React from "react";
import { ExternalLink, Landmark, Volume2, VolumeX } from "lucide-react";
import { DataNotice } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAsyncData, useFarmContext, useVoice } from "@/hooks";
import { getCopy } from "@/lib/i18n";
import { referenceDataService } from "@/services";

export function SchemesModule() {
  const { language } = useFarmContext();
  const copy = getCopy(language);
  const voice = useVoice(language);
  const schemesState = useAsyncData(() => referenceDataService.listSchemes(), []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold">{copy.more.items.schemes.title}</h1>
        <p className="text-sm text-muted-foreground mt-1">{copy.more.items.schemes.desc}</p>
      </div>

      <DataNotice tone="info">
        {language === "te"
          ? "పూర్తి అర్హత మరియు చివరి తేదీల కోసం అధికారిక .gov.in వెబ్‌సైట్‌ను తప్పకుండా చూడండి."
          : "Always confirm latest eligibility rules and deadlines on the official .gov.in portals."}
      </DataNotice>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(schemesState.data ?? []).map((s) => {
          const isPlaying = voice.speakingId === s.id && voice.isSpeaking;
          return (
            <div key={s.id} className="rounded-3xl border border-border bg-card p-5 shadow-sm flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-800 border border-amber-200">
                      <Landmark className="h-5 w-5" />
                    </div>
                    <Badge variant="secondary">{s.code}</Badge>
                  </div>
                  <Badge variant="outline">{s.category}</Badge>
                </div>
                <h2 className="text-base font-bold text-foreground">{s.name}</h2>
                <div className="rounded-2xl bg-forest-50 border border-forest-200 p-3 text-sm font-medium text-forest-950">
                  {s.keyBenefit}
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{s.summary}</p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/70">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="rounded-full font-semibold"
                  onClick={() => voice.speak(`${s.name}. ${s.keyBenefit}`, s.id)}
                >
                  {isPlaying ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  {isPlaying ? copy.common.stop : copy.common.listen}
                </Button>
                <Button variant="outline" size="sm" className="rounded-full font-semibold" asChild>
                  <a href={s.officialUrl} target="_blank" rel="noopener noreferrer">
                    {language === "te" ? "అధికారిక సైట్" : "Official Site"}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
