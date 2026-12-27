"use client";

import React, { useEffect, useState } from "react";
import { Check, Download, RotateCcw, Save } from "lucide-react";
import { DataNotice } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useFarmContext } from "@/hooks";
import { getCopy } from "@/lib/i18n";
import { downloadTextFile } from "@/lib/utils";
import { financeService } from "@/services";
import { FarmerPreferences } from "@/types";

export function SettingsModule() {
  const { farms, preferences, language, setLanguage, updatePreferences, resetAllDemoData } =
    useFarmContext();
  const copy = getCopy(language);
  const [draft, setDraft] = useState<FarmerPreferences>(preferences);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDraft(preferences);
  }, [preferences]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    updatePreferences(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 2200);
  }

  async function handleExport() {
    const ledger = await financeService.listEntries();
    downloadTextFile(
      "agrisphere-backup.json",
      JSON.stringify({ exportedAt: new Date().toISOString(), farms, ledger, preferences: draft }, null, 2),
      "application/json"
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold">{copy.more.items.settings.title}</h1>
        <p className="text-sm text-muted-foreground mt-1">{copy.more.items.settings.desc}</p>
      </div>

      <form onSubmit={handleSave} className="rounded-3xl border border-border bg-card p-6 shadow-sm space-y-5">
        <div className="space-y-2">
          <Label>{language === "te" ? "మీ పేరు" : "Your Name"}</Label>
          <Input
            value={draft.farmerName}
            onChange={(e) => setDraft({ ...draft, farmerName: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <Label>{language === "te" ? "భాష (Language)" : "Language"}</Label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setLanguage("te")}
              className={`rounded-2xl border-2 py-3 text-sm font-bold ${
                language === "te" ? "border-forest-700 bg-forest-50 text-forest-900" : "border-border"
              }`}
            >
              తెలుగు
            </button>
            <button
              type="button"
              onClick={() => setLanguage("en")}
              className={`rounded-2xl border-2 py-3 text-sm font-bold ${
                language === "en" ? "border-forest-700 bg-forest-50 text-forest-900" : "border-border"
              }`}
            >
              English
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <Label>{language === "te" ? "భూమి కొలత" : "Land Unit"}</Label>
          <div className="grid grid-cols-2 gap-3">
            {(["acres", "hectares"] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setDraft({ ...draft, areaUnit: u })}
                className={`rounded-2xl border-2 py-2.5 text-sm font-semibold capitalize ${
                  draft.areaUnit === u ? "border-forest-700 bg-forest-50 text-forest-900" : "border-border"
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 pt-2 border-t border-border/70">
          <span className="text-sm font-medium">
            {language === "te" ? "రోడ్డు మ్యాప్ చూపించు" : "Show road map tiles"}
          </span>
          <Switch
            checked={draft.enableMapBasemapTiles}
            onCheckedChange={(v) => setDraft({ ...draft, enableMapBasemapTiles: v })}
          />
        </div>

        <Button type="submit" size="lg" className="w-full rounded-full font-bold">
          {saved ? <Check className="h-5 w-5" /> : <Save className="h-5 w-5" />}
          {saved ? "Saved!" : copy.common.save}
        </Button>
      </form>

      <div className="rounded-3xl border border-border bg-card p-6 shadow-sm space-y-3">
        <Button variant="outline" className="w-full rounded-full font-semibold" onClick={() => void handleExport()}>
          <Download className="h-4 w-4" />
          {language === "te" ? "నా సమాచారాన్ని డౌన్‌లోడ్ చేయండి" : "Download Backup (JSON)"}
        </Button>
        <Button
          variant="outline"
          className="w-full rounded-full font-semibold text-destructive border-red-200 hover:bg-red-50"
          onClick={async () => {
            if (window.confirm("Reset all local changes back to default sample farms?")) {
              await resetAllDemoData();
            }
          }}
        >
          <RotateCcw className="h-4 w-4" />
          {language === "te" ? "నమూనా సమాచారాన్ని రీసెట్ చేయండి" : "Reset Sample Data"}
        </Button>
        <DataNotice tone="info">
          {language === "te"
            ? "డేటా అంతా మీ బ్రౌజర్‌లోనే భద్రపరచబడుతుంది. సర్వర్ లేదా డేటాబేస్ లేదు."
            : "All edits stay inside your browser localStorage. No database or server is used."}
        </DataNotice>
      </div>
    </div>
  );
}
