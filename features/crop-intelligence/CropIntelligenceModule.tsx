"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarDays,
  Droplets,
  FlaskConical,
  Loader2,
  MessageCircle,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { CropIllustration } from "@/components/visual/CropVisuals";
import { DataNotice } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAsyncData, useFarmContext } from "@/hooks";
import { getCopy, localizeCropName } from "@/lib/i18n";
import { aiAssistantService, referenceDataService, simulationService, soilService } from "@/services";

interface CropRecItem {
  crop: string;
  scorePct: number;
  reasons: string[];
}

interface CropRecResponse {
  status: string;
  message?: string;
  error?: string;
  missingFields?: string[];
  model?: string;
  offlineMetrics?: {
    cv5FoldAccuracy?: number;
    testTop1?: number;
    testTop3?: number;
    testMacroF1?: number;
  };
  feasibilityWarnings?: string[];
  recommendations?: CropRecItem[];
  provenance?: { source: string; note?: string };
}

export function CropIntelligenceModule() {
  const router = useRouter();
  const { selectedFarm, language } = useFarmContext();
  const isTe = language === "te";
  const copy = getCopy(language);
  const cropsState = useAsyncData(() => referenceDataService.listCrops(), []);
  const weatherState = useAsyncData(
    () =>
      selectedFarm
        ? referenceDataService.getWeatherSnapshot(
            `${selectedFarm.district}, ${selectedFarm.state}`,
            selectedFarm.center
          )
        : Promise.resolve(null),
    [selectedFarm?.id, selectedFarm?.center.lat, selectedFarm?.center.lng]
  );
  const soilState = useAsyncData(
    () => (selectedFarm ? soilService.listSoilTests(selectedFarm.id) : Promise.resolve([])),
    [selectedFarm?.id]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(["crop_cotton", "crop_wheat"]);

  // ML Crop Recommendation inputs (NEVER invent missing soil NPK!)
  const [nVal, setNVal] = useState("");
  const [pVal, setPVal] = useState("");
  const [kVal, setKVal] = useState("");
  const [phVal, setPhVal] = useState("");
  const [tempVal, setTempVal] = useState("");
  const [humVal, setHumVal] = useState("");
  const [rainVal, setRainVal] = useState("");
  const [running, setRunning] = useState(false);
  const [recResult, setRecResult] = useState<CropRecResponse | null>(null);
  const [lastRecId, setLastRecId] = useState<string>("");
  const [lastRecCreatedAt, setLastRecCreatedAt] = useState<string>("");

  // Restore last saved recommendation so returning from Simulator preserves results!
  useEffect(() => {
    let active = true;
    void aiAssistantService.getLastCropRecommendation(selectedFarm?.id ?? null).then((saved) => {
      if (!active || !saved || !saved.recommendations?.length) return;
      setRecResult((prev) => {
        if (prev?.status === "ok" && prev.recommendations?.length) return prev;
        return {
          status: "ok",
          model: saved.model,
          recommendations: saved.recommendations,
          feasibilityWarnings: saved.feasibilityWarnings,
          missingFields: saved.missingFields,
          offlineMetrics: saved.offlineMetrics,
          provenance: { source: saved.methodology },
        };
      });
      setLastRecId(saved.id);
      setLastRecCreatedAt(saved.createdAt);
      if (saved.inputs.N !== null) setNVal(String(saved.inputs.N));
      if (saved.inputs.P !== null) setPVal(String(saved.inputs.P));
      if (saved.inputs.K !== null) setKVal(String(saved.inputs.K));
      if (saved.inputs.ph !== null) setPhVal(String(saved.inputs.ph));
      if (saved.inputs.rainfall !== null) setRainVal(String(saved.inputs.rainfall));
    });
    return () => {
      active = false;
    };
  }, [selectedFarm?.id]);

  // Pre-fill ONLY verified available measurements from live weather & farmer's Soil Health Card
  useEffect(() => {
    const w = weatherState.data;
    if (w) {
      setTempVal(String(w.currentTempC));
      setHumVal(String(w.humidityPct));
    }
  }, [weatherState.data]);

  useEffect(() => {
    const t = soilState.data?.[0];
    if (t) {
      if (t.ph !== null) setPhVal(String(t.ph));
      if (t.nitrogenKgHa !== null) setNVal(String(t.nitrogenKgHa));
      if (t.phosphorusKgHa !== null) setPVal(String(t.phosphorusKgHa));
      if (t.potassiumKgHa !== null) setKVal(String(t.potassiumKgHa));
    }
  }, [soilState.data]);

  async function runRecommendation(e: React.FormEvent) {
    e.preventDefault();
    setRunning(true);
    try {
      const parseOpt = (v: string) => (v.trim() === "" ? null : Number(v));
      const res = await fetch("/api/crop-recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          N: parseOpt(nVal),
          P: parseOpt(pVal),
          K: parseOpt(kVal),
          ph: parseOpt(phVal),
          temperature: parseOpt(tempVal),
          humidity: parseOpt(humVal),
          rainfall: parseOpt(rainVal),
        }),
      });
      const data = (await res.json().catch(() => null)) as CropRecResponse | null;
      if (!res.ok || !data) {
        setRecResult({
          status: "error",
          error:
            data?.error ||
            data?.message ||
            (isTe
              ? "పంట సూచన సేవ తాత్కాలికంగా అందుబాటులో లేదు. దయచేసి మళ్లీ ప్రయత్నించండి."
              : "Unable to run crop recommendation right now. Please try again."),
        });
        return;
      }
      setRecResult(data);

      // Persist structured recommendation record so Gemini AI follow-ups have full evidence
      if (data.status === "ok" && data.recommendations && data.recommendations.length > 0) {
        const latestSoil = soilState.data?.[0];
        const recId = `rec_${Date.now()}`;
        const createdAt = new Date().toISOString();
        setLastRecId(recId);
        setLastRecCreatedAt(createdAt);
        await aiAssistantService.saveCropRecommendation({
          id: recId,
          farmId: selectedFarm?.id ?? null,
          farmName: selectedFarm?.name ?? "Selected Farm",
          location: selectedFarm
            ? [selectedFarm.village, selectedFarm.district, selectedFarm.state].filter(Boolean).join(", ")
            : "Location not set",
          season: selectedFarm?.season,
          previousCrop: selectedFarm?.primaryCrop,
          waterSource: selectedFarm ? `${selectedFarm.primaryIrrigation} (${selectedFarm.waterSource})` : undefined,
          areaAcres: selectedFarm?.totalAreaAcres || undefined,
          soilSource: latestSoil
            ? `Soil Health Card (${latestSoil.sampleDate}) + farmer inputs`
            : "Farmer-entered values (no Soil Health Card linked)",
          inputs: {
            N: parseOpt(nVal),
            P: parseOpt(pVal),
            K: parseOpt(kVal),
            ph: parseOpt(phVal),
            temperature: parseOpt(tempVal),
            humidity: parseOpt(humVal),
            rainfall: parseOpt(rainVal),
          },
          recommendations: data.recommendations,
          feasibilityWarnings: data.feasibilityWarnings ?? [],
          missingFields: data.missingFields ?? [],
          model: data.model ?? "RandomForestClassifier (22 crops)",
          methodology: data.provenance?.source ?? "scikit-learn RandomForest offline trained model",
          offlineMetrics: data.offlineMetrics,
          createdAt,
        });
      }
    } catch {
      setRecResult({
        status: "error",
        error: isTe
          ? "నెట్‌వర్క్ లోపం లేదా సర్వర్ స్పందించలేదు. దయచేసి మళ్లీ ప్రయత్నించండి."
          : "Network error while running crop recommendation. Please check your connection and try again.",
      });
    } finally {
      setRunning(false);
    }
  }

  const crops = cropsState.data ?? [];
  const chosen = crops.filter((c) => selectedIds.includes(c.id));

  function toggle(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  }

  async function handleSimulateCrop(rec: CropRecItem) {
    if (!recResult?.recommendations?.length) return;
    const latestSoil = soilState.data?.[0] ?? null;
    const w = weatherState.data ?? null;
    const parseOpt = (v: string) => (v.trim() === "" ? null : Number(v));

    await simulationService.saveHandoff({
      recommendationId: lastRecId || `rec_${Date.now()}`,
      recommendationCreatedAt: lastRecCreatedAt || new Date().toISOString(),
      farmId: selectedFarm?.id ?? null,
      farmName: selectedFarm?.name ?? "Selected Farm",
      location: selectedFarm
        ? [selectedFarm.village, selectedFarm.district, selectedFarm.state].filter(Boolean).join(", ")
        : "Location not set",
      areaAcres: selectedFarm && selectedFarm.totalAreaAcres > 0 ? selectedFarm.totalAreaAcres : null,
      season: selectedFarm?.season,
      waterSource: selectedFarm?.waterSource,
      irrigationMethod: selectedFarm?.primaryIrrigation,
      selectedCrop: rec,
      allRecommendations: recResult.recommendations,
      soil: {
        type: selectedFarm?.soilType,
        ph: parseOpt(phVal) ?? latestSoil?.ph ?? null,
        ecDsM: latestSoil?.ecDsM ?? null,
        organicCarbonPct: latestSoil?.organicCarbonPct ?? null,
        nitrogenKgHa: parseOpt(nVal) ?? latestSoil?.nitrogenKgHa ?? null,
        phosphorusKgHa: parseOpt(pVal) ?? latestSoil?.phosphorusKgHa ?? null,
        potassiumKgHa: parseOpt(kVal) ?? latestSoil?.potassiumKgHa ?? null,
        moisturePct: selectedFarm?.waterStatusPct ?? null,
        source: latestSoil
          ? `Soil Health Card (${latestSoil.sampleDate}) + entered inputs`
          : "Farmer-entered values (no lab soil card linked)",
      },
      weather: {
        temperatureC: parseOpt(tempVal) ?? w?.currentTempC ?? null,
        humidityPct: parseOpt(humVal) ?? w?.humidityPct ?? null,
        rainfallMm: parseOpt(rainVal) ?? null,
        et0Mm: w?.evapotranspirationMm ?? null,
        isIllustrative: w?.isIllustrative,
      },
      feasibilityWarnings: recResult.feasibilityWarnings ?? [],
      missingFields: recResult.missingFields ?? [],
      methodology: recResult.provenance?.source ?? "scikit-learn RandomForest (22 crops)",
    });

    router.push(`/simulate?from=recommend&crop=${encodeURIComponent(rec.crop)}`);
  }

  const geminiExplainPrompt = recResult?.recommendations?.length
    ? `Explain my ML crop recommendations: ${recResult.recommendations.map((r) => `${r.crop} (${r.scorePct}%)`).join(", ")} for my farm ${selectedFarm?.name ?? ""}. Include limitations and what to confirm before planting.`
    : "";

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
          {copy.more.items.crops.title}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {isTe
            ? "నిజమైన ML పంట సూచనలు (మీ మట్టి వివరాల ఆధారంగా) మరియు పంటల పోలిక."
            : "Real scikit-learn top-3 crop recommendations from measured inputs, plus visual crop comparison."}
        </p>
      </div>

      {/* Real ML Crop Recommendation Service */}
      <section className="rounded-3xl border-2 border-forest-200 bg-card p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-forest-700" />
            <h2 className="text-lg font-bold text-foreground">
              {isTe ? "ML పంట సూచన (Top-3)" : "ML Crop Recommender (Top-3)"}
            </h2>
          </div>
          <Badge variant="success">RandomForest · 22 Crops · Real Inference</Badge>
        </div>

        <DataNotice tone="info">
          {isTe
            ? "మట్టి N, P, K విలువలు లేకపోతే మేము ఊహించి నింపము. దయచేసి మీ మట్టి పరీక్ష కార్డ్ మరియు సీజనల్ వర్షపాతం (mm) నమోదు చేయండి."
            : "AgriSphere never invents soil NPK values. Weather temperature & humidity auto-fill from Open-Meteo; enter measured Soil Health Card NPK, pH, and expected seasonal rainfall (mm)."}
        </DataNotice>

        <form onSubmit={runRecommendation} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            <div className="space-y-1">
              <Label>Nitrogen (N)</Label>
              <Input type="number" step="any" value={nVal} onChange={(e) => setNVal(e.target.value)} placeholder="e.g. 90" />
            </div>
            <div className="space-y-1">
              <Label>Phosphorus (P)</Label>
              <Input type="number" step="any" value={pVal} onChange={(e) => setPVal(e.target.value)} placeholder="e.g. 42" />
            </div>
            <div className="space-y-1">
              <Label>Potassium (K)</Label>
              <Input type="number" step="any" value={kVal} onChange={(e) => setKVal(e.target.value)} placeholder="e.g. 43" />
            </div>
            <div className="space-y-1">
              <Label>Soil pH</Label>
              <Input type="number" step="0.1" value={phVal} onChange={(e) => setPhVal(e.target.value)} placeholder="e.g. 6.5" />
            </div>
            <div className="space-y-1">
              <Label>Temp (°C)</Label>
              <Input type="number" step="0.1" value={tempVal} onChange={(e) => setTempVal(e.target.value)} placeholder="e.g. 24" />
            </div>
            <div className="space-y-1">
              <Label>Humidity (%)</Label>
              <Input type="number" step="0.1" value={humVal} onChange={(e) => setHumVal(e.target.value)} placeholder="e.g. 78" />
            </div>
            <div className="space-y-1">
              <Label>Rainfall (mm)</Label>
              <Input type="number" step="1" value={rainVal} onChange={(e) => setRainVal(e.target.value)} placeholder="e.g. 200" />
            </div>
          </div>

          <Button type="submit" size="lg" className="rounded-full font-bold px-6" disabled={running}>
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {running
              ? isTe ? "లెక్కిస్తున్నాము..." : "Running Model..."
              : isTe ? "పంట సూచనలు పొందండి" : "Run Crop Recommendation"}
          </Button>
        </form>

        {recResult?.status === "missing_inputs" && (
          <DataNotice tone="warning" title="Missing Required Inputs:">
            {recResult.message} Missing: <strong>{recResult.missingFields?.join(", ")}</strong>.
          </DataNotice>
        )}

        {recResult?.status === "error" && (
          <DataNotice tone="warning" title={isTe ? "లోపం:" : "Recommendation Error:"}>
            {recResult.error ||
              recResult.message ||
              (isTe
                ? "పంట సూచన సేవ విఫలమైంది. దయచేసి మళ్లీ ప్రయత్నించండి."
                : "Crop recommendation service failed. Please try again.")}
          </DataNotice>
        )}

        {recResult?.status === "ok" && recResult.recommendations && (
          <div className="space-y-4 pt-2 border-t border-border">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {recResult.recommendations.map((rec, i) => (
                <div
                  key={rec.crop}
                  className={`rounded-2xl border-2 p-4 space-y-2 ${
                    i === 0 ? "border-forest-600 bg-forest-50/70" : "border-border bg-background"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <CropIllustration cropName={rec.crop} className="h-11 w-11" />
                      <div>
                        <div className="text-[10px] font-bold uppercase text-muted-foreground">#{i + 1} Match</div>
                        <div className="font-bold text-base capitalize text-foreground">{rec.crop}</div>
                      </div>
                    </div>
                    <Badge variant={i === 0 ? "success" : "secondary"}>{rec.scorePct}%</Badge>
                  </div>
                  <ul className="text-[11px] text-muted-foreground space-y-1 list-disc pl-4">
                    {rec.reasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                  <Button
                    type="button"
                    size="sm"
                    variant={i === 0 ? "default" : "outline"}
                    className="w-full rounded-full text-xs font-bold mt-1"
                    onClick={() => void handleSimulateCrop(rec)}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    {isTe ? "ఈ పంటను సిమ్యులేట్ చేయండి" : "Simulate this crop"}
                  </Button>
                </div>
              ))}
            </div>

            {recResult.feasibilityWarnings && recResult.feasibilityWarnings.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
                <div>{recResult.feasibilityWarnings.join(" ")}</div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-muted-foreground">
              <span>
                {recResult.provenance?.source} · Offline 5-fold CV:{" "}
                {recResult.offlineMetrics?.cv5FoldAccuracy
                  ? `${(recResult.offlineMetrics.cv5FoldAccuracy * 100).toFixed(1)}%`
                  : "—"}
                , Test Top-3:{" "}
                {recResult.offlineMetrics?.testTop3
                  ? `${(recResult.offlineMetrics.testTop3 * 100).toFixed(1)}%`
                  : "—"}
              </span>
              <Button variant="outline" size="sm" className="rounded-full font-semibold" asChild>
                <Link href={`/assistant?q=${encodeURIComponent(geminiExplainPrompt)}`}>
                  <MessageCircle className="h-3.5 w-3.5" />
                  Ask Gemini to Explain
                </Link>
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* Picture-first crop grid */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-foreground">
          {isTe ? "పంటల పోలిక" : "Compare Reference Crops"}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {crops.map((crop) => {
            const active = selectedIds.includes(crop.id);
            return (
              <button
                key={crop.id}
                type="button"
                onClick={() => toggle(crop.id)}
                className={`rounded-3xl border-2 p-4 flex flex-col items-center text-center gap-2 transition-all ${
                  active
                    ? "border-forest-700 bg-forest-50 shadow-sm"
                    : "border-border bg-card hover:border-sage-300"
                }`}
              >
                <CropIllustration cropName={crop.name} className="h-16 w-16" />
                <div className="font-bold text-sm text-foreground">
                  {localizeCropName(crop.name, language)}
                </div>
                <Badge variant={active ? "default" : "secondary"}>{crop.season}</Badge>
              </button>
            );
          })}
        </div>
      </div>

      {chosen.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {chosen.map((crop) => (
            <div key={crop.id} className="rounded-3xl border border-border bg-card p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-4">
                <CropIllustration cropName={crop.name} className="h-16 w-16" />
                <div>
                  <h2 className="text-xl font-bold">{localizeCropName(crop.name, language)}</h2>
                  <p className="text-xs text-muted-foreground">{crop.season} · {crop.sowingWindow}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl bg-sage-50 p-3">
                  <CalendarDays className="h-5 w-5 mx-auto text-forest-700 mb-1" />
                  <div className="text-sm font-bold tabular-nums">{crop.durationDays}d</div>
                  <div className="text-[10px] text-muted-foreground">{isTe ? "రోజులు" : "Days"}</div>
                </div>
                <div className="rounded-2xl bg-sky-50 p-3">
                  <Droplets className="h-5 w-5 mx-auto text-sky-700 mb-1" />
                  <div className="text-sm font-bold tabular-nums">{crop.waterRequirementMm} mm</div>
                  <div className="text-[10px] text-muted-foreground">{isTe ? "నీరు" : "Water"}</div>
                </div>
                <div className="rounded-2xl bg-amber-50 p-3">
                  <FlaskConical className="h-5 w-5 mx-auto text-amber-700 mb-1" />
                  <div className="text-sm font-bold tabular-nums">
                    {crop.npkRatioKgPerAcre.n}:{crop.npkRatioKgPerAcre.p}:{crop.npkRatioKgPerAcre.k}
                  </div>
                  <div className="text-[10px] text-muted-foreground">NPK/ac</div>
                </div>
              </div>

              <p className="text-sm text-muted-foreground leading-relaxed">{crop.notes}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
