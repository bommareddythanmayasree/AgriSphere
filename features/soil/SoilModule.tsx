"use client";

import React, { useState } from "react";
import { FlaskConical, Globe2, Loader2, Plus, Trash2, Volume2, VolumeX } from "lucide-react";
import { DataNotice } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAsyncData, useFarmContext, useVoice } from "@/hooks";
import { interpretSoilTest } from "@/lib/agronomy/engine";
import { formatDateShort } from "@/lib/format";
import { getCopy, localizeCropName } from "@/lib/i18n";
import { soilService } from "@/services";
import { SoilGridsSnapshot } from "@/types";

export function SoilModule() {
  const { selectedFarm, language } = useFarmContext();
  const copy = getCopy(language);
  const voice = useVoice(language);
  const testsState = useAsyncData(
    () => soilService.listSoilTests(selectedFarm?.id),
    [selectedFarm?.id]
  );

  const [gridsData, setGridsData] = useState<SoilGridsSnapshot | null>(null);
  const [gridsLoading, setGridsLoading] = useState(false);
  const [gridsError, setGridsError] = useState<string | null>(null);

  // Farmer Soil Health Card form
  const [ph, setPh] = useState("6.8");
  const [oc, setOc] = useState("0.65");
  const [nVal, setNVal] = useState("");
  const [pVal, setPVal] = useState("");
  const [kVal, setKVal] = useState("");
  const [labName, setLabName] = useState("");

  const latestTest = testsState.data?.[0] ?? null;
  const interpretation = interpretSoilTest(latestTest, selectedFarm?.primaryCrop);

  async function handleSoilGridsLookup() {
    if (!selectedFarm) return;
    setGridsLoading(true);
    setGridsError(null);
    const result = await soilService.lookupSoilGrids(
      selectedFarm.center.lat,
      selectedFarm.center.lng
    );
    setGridsLoading(false);
    if (!result) {
      setGridsError(
        language === "te"
          ? "ISRIC SoilGrids సేవ ప్రస్తుతం అందుబాటులో లేదు. మీ మట్టి పరీక్ష కార్డ్ వివరాలు కింద నమోదు చేయండి."
          : "ISRIC SoilGrids is temporarily unreachable. Enter your lab/Soil Health Card values below."
      );
      return;
    }
    setGridsData(result);
  }

  async function handleSaveTest(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarm) return;
    await soilService.saveSoilTest({
      farmId: selectedFarm.id,
      sampleDate: new Date().toISOString().slice(0, 10),
      labName: labName.trim() || undefined,
      ph: ph ? Number(ph) : null,
      organicCarbonPct: oc ? Number(oc) : null,
      nitrogenKgHa: nVal ? Number(nVal) : null,
      phosphorusKgHa: pVal ? Number(pVal) : null,
      potassiumKgHa: kVal ? Number(kVal) : null,
    });
    testsState.setData(await soilService.listSoilTests(selectedFarm.id));
    setLabName("");
    setNVal("");
    setPVal("");
    setKVal("");
  }

  const summaryMsg = language === "te" ? interpretation.summaryTe : interpretation.summaryEn;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            {language === "te" ? "మట్టి ఆరోగ్యం" : "Soil Intelligence"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {selectedFarm
              ? `${selectedFarm.name} · ${localizeCropName(selectedFarm.primaryCrop, language)}`
              : ""}
          </p>
        </div>

        <Button
          size="lg"
          variant="outline"
          className="rounded-full font-bold bg-card"
          onClick={() => void handleSoilGridsLookup()}
          disabled={gridsLoading || !selectedFarm}
        >
          {gridsLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe2 className="h-4 w-4 text-forest-700" />}
          {language === "te" ? "SoilGrids ఆధారం చూడండి" : "Lookup Global SoilGrids"}
        </Button>
      </div>

      {/* Interpretation banner */}
      <div className="rounded-3xl border-2 border-earth-200 bg-earth-50/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-earth-800" />
            <span className="font-bold text-base text-foreground">
              {language === "te" ? "మట్టి పరిస్థితి సారాంశం" : "Soil Health Summary"}
            </span>
          </div>
          <p className="text-sm text-foreground/85 leading-relaxed">{summaryMsg}</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="rounded-full font-semibold shrink-0"
          onClick={() => voice.speak(summaryMsg, "soil_sum")}
        >
          {voice.speakingId === "soil_sum" && voice.isSpeaking ? (
            <VolumeX className="h-4 w-4" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
          {copy.common.listen}
        </Button>
      </div>

      {gridsError && <DataNotice tone="warning">{gridsError}</DataNotice>}

      {/* External ISRIC SoilGrids card */}
      {gridsData && (
        <div className="rounded-3xl border border-sky-200 bg-sky-50/60 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-sky-950">
              ISRIC SoilGrids v2.0 (0–5 cm Topsoil)
            </h2>
            <Badge variant="info">Verified External · Satellite Baseline</Badge>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center">
            {[
              { label: "pH", val: gridsData.ph ?? "—" },
              { label: "Clay %", val: gridsData.clayPct !== null ? `${gridsData.clayPct}%` : "—" },
              { label: "Sand %", val: gridsData.sandPct !== null ? `${gridsData.sandPct}%` : "—" },
              { label: "Silt %", val: gridsData.siltPct !== null ? `${gridsData.siltPct}%` : "—" },
              { label: "Carbon (g/kg)", val: gridsData.socGKg ?? "—" },
              { label: "Nitrogen (g/kg)", val: gridsData.nitrogenGKg ?? "—" },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl bg-card border border-sky-200/80 p-3">
                <div className="text-xs text-muted-foreground">{item.label}</div>
                <div className="text-lg font-bold tabular-nums text-foreground mt-0.5">{item.val}</div>
              </div>
            ))}
          </div>
          <p className="text-xs text-sky-950/80">{gridsData.provenance.note}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Record Farmer Soil Test */}
        <form
          onSubmit={handleSaveTest}
          className="lg:col-span-6 rounded-3xl border border-border bg-card p-6 shadow-sm space-y-4"
        >
          <h2 className="text-lg font-bold">
            {language === "te" ? "మట్టి పరీక్ష కార్డ్ నమోదు" : "Record Lab / Soil Health Card"}
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>pH (4–9.5)</Label>
              <Input type="number" step="0.1" min="3.5" max="10" value={ph} onChange={(e) => setPh(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{language === "te" ? "సేంద్రీయ కర్బనం (%)" : "Organic Carbon (%)"}</Label>
              <Input type="number" step="0.05" min="0" max="10" value={oc} onChange={(e) => setOc(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Nitrogen (kg/ha)</Label>
              <Input type="number" value={nVal} onChange={(e) => setNVal(e.target.value)} placeholder="Optional" />
            </div>
            <div className="space-y-1.5">
              <Label>Phosphorus (kg/ha)</Label>
              <Input type="number" value={pVal} onChange={(e) => setPVal(e.target.value)} placeholder="Optional" />
            </div>
            <div className="space-y-1.5">
              <Label>Potassium (kg/ha)</Label>
              <Input type="number" value={kVal} onChange={(e) => setKVal(e.target.value)} placeholder="Optional" />
            </div>
            <div className="space-y-1.5">
              <Label>{language === "te" ? "ల్యాబ్ పేరు" : "Lab / KVK Name"}</Label>
              <Input value={labName} onChange={(e) => setLabName(e.target.value)} placeholder="Optional" />
            </div>
          </div>
          <Button type="submit" size="lg" className="w-full rounded-full font-bold">
            <Plus className="h-5 w-5" />
            {language === "te" ? "మట్టి నివేదిక భద్రపరచండి" : "Save Soil Test"}
          </Button>
        </form>

        {/* Recorded history */}
        <div className="lg:col-span-6 rounded-3xl border border-border bg-card p-6 shadow-sm space-y-3">
          <h2 className="text-lg font-bold">
            {language === "te" ? "నమోదు చేసిన పరీక్షలు" : "Saved Soil Tests"}
          </h2>
          {(testsState.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {language === "te" ? "ఇంకా పరీక్షలు నమోదు కాలేదు." : "No soil lab reports saved yet."}
            </p>
          ) : (
            <div className="space-y-3">
              {(testsState.data ?? []).map((t) => (
                <div key={t.id} className="rounded-2xl border border-border bg-background p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="success">Farmer Entered</Badge>
                      <span className="font-semibold">{formatDateShort(t.sampleDate)}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={async () => {
                        await soilService.deleteSoilTest(t.id);
                        testsState.setData(await soilService.listSoilTests(selectedFarm?.id));
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div>pH: <strong>{t.ph ?? "—"}</strong></div>
                    <div>OC: <strong>{t.organicCarbonPct !== null ? `${t.organicCarbonPct}%` : "—"}</strong></div>
                    <div>N: <strong>{t.nitrogenKgHa ?? "—"}</strong></div>
                    <div>P: <strong>{t.phosphorusKgHa ?? "—"}</strong></div>
                    <div>K: <strong>{t.potassiumKgHa ?? "—"}</strong></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
