"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Package,
  Sprout,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { PostHarvestModule } from "@/features/post-harvest/PostHarvestModule";
import { CropIllustration } from "@/components/visual/CropVisuals";
import { DataNotice } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsyncData, useFarmContext } from "@/hooks";
import { calculateIrrigationNeed, getCropLifecycle, interpretSoilTest } from "@/lib/agronomy/engine";
import { generateEarlyWarnings } from "@/lib/agronomy/earlyWarning";
import { formatArea, formatINR } from "@/lib/format";
import { getCopy, localizeCropName } from "@/lib/i18n";
import { financeService, referenceDataService, soilService } from "@/services";

type YieldTab = "forecast" | "progress" | "harvest" | "finance";

export function YieldForecastModule() {
  const { selectedFarm, preferences, language } = useFarmContext();
  const isTe = language === "te";
  const copy = getCopy(language);
  const [tab, setTab] = useState<YieldTab>("forecast");

  // Transparent editable cost assumptions for Financial Outcome tab
  const [harvestCostInr, setHarvestCostInr] = useState("6500");
  const [transportStorageInr, setTransportStorageInr] = useState("4200");
  const [expectedPricePerQ, setExpectedPricePerQ] = useState("5800");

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

  const ledgerState = useAsyncData(
    () => (selectedFarm ? financeService.listEntries(selectedFarm.id) : Promise.resolve([])),
    [selectedFarm?.id]
  );

  const harvestState = useAsyncData(
    () => referenceDataService.listHarvestHistory(selectedFarm?.id),
    [selectedFarm?.id]
  );

  const lifecycle = getCropLifecycle(selectedFarm?.primaryCrop);
  const [lowPerAcre, highPerAcre] = lifecycle.typicalYieldPerAcreQ;
  const acres = selectedFarm?.totalAreaAcres || 0;
  const estLow = acres > 0 ? Math.round(acres * lowPerAcre) : 0;
  const estHigh = acres > 0 ? Math.round(acres * highPerAcre) : 0;
  const estMid = Math.round((estLow + estHigh) / 2);

  const weather = weatherState.data;
  const latestSoil = soilState.data?.[0] ?? null;
  const soilEval = useMemo(
    () => interpretSoilTest(latestSoil, selectedFarm?.primaryCrop),
    [latestSoil, selectedFarm?.primaryCrop]
  );

  const rain48h = weather
    ? weather.forecast7Day.slice(0, 2).reduce((sum, d) => sum + d.rainMm, 0)
    : 0;

  const waterBalance = useMemo(() => {
    if (!selectedFarm || !weather || weather.evapotranspirationMm <= 0) return null;
    return calculateIrrigationNeed({
      cropName: selectedFarm.primaryCrop,
      stage: selectedFarm.growthStage,
      areaAcres: Math.max(selectedFarm.totalAreaAcres, 1),
      et0MmPerDay: weather.evapotranspirationMm,
      forecastRainMmNext48h: rain48h,
      irrigationMethod: selectedFarm.primaryIrrigation,
    });
  }, [selectedFarm, weather, rain48h]);

  const warnings = useMemo(() => {
    if (!selectedFarm || !weather) return [];
    return generateEarlyWarnings({
      weather,
      cropName: selectedFarm.primaryCrop,
      growthStage: selectedFarm.growthStage,
      areaAcres: Math.max(selectedFarm.totalAreaAcres, 1),
      irrigationMethod: selectedFarm.primaryIrrigation,
    });
  }, [selectedFarm, weather]);

  // Evidence-backed improvement opportunities (never invent fake % yield gains!)
  const opportunities = useMemo(() => {
    const list: {
      title: string;
      happening: string;
      why: string;
      action: string;
      when: string;
      evidence: string;
      href: string;
      cta: string;
      severity: "high" | "watch" | "good";
    }[] = [];

    if (waterBalance?.recommendation === "water_now") {
      list.push({
        title: isTe ? "నీటిపారుదల సమయం" : "Irrigation Timing Needs Attention",
        happening: `Estimated daily crop demand is ~${waterBalance.etcMmDay} mm ETc with ${rain48h.toFixed(1)} mm rain in 48h.`,
        why: `During ${selectedFarm?.growthStage ?? "active growth"}, moisture deficit can limit grain/boll fill.`,
        action: "Verify root-zone moisture physically and plan an early-morning watering.",
        when: "Today / next 24h",
        evidence: weather && !weather.isIllustrative ? "Open-Meteo live ET₀ + FAO-56" : "Sample weather fallback",
        href: "/irrigation",
        cta: "Open Irrigation Plan",
        severity: "high",
      });
    } else if (waterBalance?.recommendation === "skip_rain") {
      list.push({
        title: isTe ? "వర్ష సూచన — నీటిని ఆదా చేయండి" : "Rainfall Offset Opportunity",
        happening: `${rain48h.toFixed(1)} mm rain is forecast within 48 hours.`,
        why: "Avoiding redundant pumping saves electricity and lowers waterlogging risk.",
        action: "Hold scheduled watering and inspect drainage furrows before rain.",
        when: "Next 48h",
        evidence: weather && !weather.isIllustrative ? "Open-Meteo 48h forecast" : "Sample fallback",
        href: "/irrigation",
        cta: "Review Schedule",
        severity: "good",
      });
    }

    if (!latestSoil) {
      list.push({
        title: isTe ? "మట్టి పరీక్ష అందుబాటులో లేదు" : "Soil Nutrient Data Missing",
        happening: "No physical Soil Health Card test is linked to this farm.",
        why: "Balanced NPK and pH prevent silent yield drag and wasteful fertilizer spend.",
        action: "Record lab NPK/pH values from a KVK/Soil Health Card test.",
        when: "Before next top-dressing",
        evidence: "Farm profile record",
        href: "/soil",
        cta: "Add Soil Test",
        severity: "watch",
      });
    } else if (soilEval.phStatus !== "optimal" && soilEval.phStatus !== "missing") {
      list.push({
        title: "Soil pH Outside Ideal Range",
        happening: `Recorded pH (${latestSoil.ph}) is ${soilEval.phStatus} for ${lifecycle.displayName}.`,
        why: "Sub-optimal pH reduces phosphorus and micronutrient uptake.",
        action: "Discuss soil amendments with your local agricultural extension officer.",
        when: "Pre-season / next stage",
        evidence: `Farmer soil test (${latestSoil.sampleDate})`,
        href: "/soil",
        cta: "Review Soil Report",
        severity: "watch",
      });
    }

    if (warnings.length > 0) {
      const top = warnings[0];
      list.push({
        title: isTe ? top.titleTe : top.titleEn,
        happening: top.evidence,
        why: top.uncertainty,
        action: isTe ? top.actionTe : top.actionEn,
        when: "Monitor over next 3–5 days",
        evidence: top.source,
        href: "/crop-health",
        cta: "Inspect Crop Health",
        severity: top.severity === "high" ? "high" : "watch",
      });
    }

    if (list.length === 0) {
      list.push({
        title: isTe ? "సాధారణ పర్యవేక్షణ కొనసాగించండి" : "Steady Crop Management",
        happening: "No urgent moisture, weather, or soil alerts flagged from current records.",
        why: "Consistent field scouting protects yield potential through maturity.",
        action: "Log field checks and verify harvest moisture targets before cutting.",
        when: "Weekly routine",
        evidence: "Active farm & weather inputs",
        href: "/tasks",
        cta: "View Farm Tasks",
        severity: "good",
      });
    }

    return list;
  }, [waterBalance, rain48h, selectedFarm, weather, latestSoil, soilEval, lifecycle, warnings, isTe]);

  const currentStageIdx = selectedFarm?.growthStage
    ? lifecycle.stages.findIndex((s) => s.stage === selectedFarm.growthStage)
    : -1;

  const recordedExpenses = (ledgerState.data ?? [])
    .filter((e) => e.type === "expense")
    .reduce((s, e) => s + e.amountInr, 0);
  const priceNum = Math.max(0, Number(expectedPricePerQ) || 0);
  const harvestCostNum = Math.max(0, Number(harvestCostInr) || 0);
  const transportNum = Math.max(0, Number(transportStorageInr) || 0);
  const estGrossRevenue = estMid * priceNum;
  const estTotalCost = recordedExpenses + harvestCostNum + transportNum;
  const estNetReturn = estGrossRevenue - estTotalCost;

  const tabs: { id: YieldTab; labelEn: string; labelTe: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "forecast", labelEn: "Forecast & Improve", labelTe: "అంచనా & మెరుగుదల", icon: TrendingUp },
    { id: "progress", labelEn: "Crop Progress", labelTe: "పంట దశలు", icon: Sprout },
    { id: "harvest", labelEn: "Harvest & Storage", labelTe: "కోత & నిల్వ", icon: Package },
    { id: "finance", labelEn: "Financial Outcome", labelTe: "ఆర్థిక ఫలితం", icon: Wallet },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            {isTe ? "దిగుబడి & కోత మేధస్సు" : "Yield & Harvest Intelligence"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {isTe
              ? "దిగుబడి అంచనా, మెరుగుదల అవకాశాలు, కోత ప్రణాళిక, నిల్వ మరియు నికర ఆదాయం."
              : "Unified yield range, evidence-backed improvement opportunities, crop progress, post-harvest storage, and net realization."}
          </p>
        </div>
        <Badge variant="warning">Reference Band · Not ML</Badge>
      </div>

      {/* Unified Section Switcher */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-full border-2 px-4 py-2 text-xs sm:text-sm font-bold transition ${
                active
                  ? "border-forest-800 bg-forest-800 text-white shadow-sm"
                  : "border-border bg-card text-foreground hover:border-sage-400"
              }`}
            >
              <Icon className="h-4 w-4" />
              {isTe ? t.labelTe : t.labelEn}
            </button>
          );
        })}
      </div>

      {/* TAB 1 — FORECAST & IMPROVEMENT */}
      {tab === "forecast" && (
        <div className="space-y-5">
          <DataNotice tone="unavailable">
            {isTe
              ? "ఇది పంట వారీగా సాధారణ సూచన పరిధి మాత్రమే — ధృవీకరించబడిన ML దిగుబడి మోడల్ ఇంకా కలపలేదు."
              : "Reference production band only — no field-validated ML yield model is connected yet. No fabricated yield-gain percentages are claimed."}
          </DataNotice>

          <div className="rounded-3xl border border-forest-200 bg-card p-6 sm:p-7 flex flex-col sm:flex-row items-center gap-6 shadow-sm">
            <CropIllustration cropName={selectedFarm?.primaryCrop} className="h-24 w-24 shrink-0" />
            <div className="space-y-2 text-center sm:text-left flex-1">
              <div className="text-xs font-bold uppercase tracking-wider text-forest-800">
                {selectedFarm?.name} · {localizeCropName(selectedFarm?.primaryCrop, language)} ·{" "}
                {selectedFarm?.growthStage ?? "Stage unset"}
              </div>
              <div className="text-3xl sm:text-4xl font-bold text-foreground tabular-nums">
                {acres > 0 ? `${estLow} – ${estHigh} ${isTe ? "క్వింటాళ్లు" : "quintals"}` : "—"}
              </div>
              <p className="text-sm text-muted-foreground">
                {acres > 0
                  ? `${lowPerAcre}–${highPerAcre} q/acre reference band across ${formatArea(acres, preferences.areaUnit)}. Forecast date: ${new Date().toISOString().slice(0, 10)}.`
                  : "Draw your actual farm boundary in Farm Management to calculate a production range."}
              </p>
            </div>
            <Button variant="outline" size="sm" className="rounded-full shrink-0" asChild>
              <Link href="/simulate">
                Test What-If <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          <div className="space-y-3">
            <h2 className="text-lg font-bold text-foreground">
              {isTe ? "దిగుబడి రక్షణ & మెరుగుదల అవకాశాలు" : "Evidence-Backed Improvement Opportunities"}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {opportunities.map((op) => (
                <div
                  key={op.title}
                  className={`rounded-2xl border p-5 space-y-2.5 shadow-sm ${
                    op.severity === "high"
                      ? "border-amber-300 bg-amber-50/70"
                      : op.severity === "watch"
                      ? "border-sky-200 bg-sky-50/60"
                      : "border-emerald-200 bg-emerald-50/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm text-foreground flex items-center gap-1.5">
                      {op.severity === "good" ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-amber-700" />
                      )}
                      {op.title}
                    </h3>
                    <span className="text-[10px] font-bold text-muted-foreground">{op.when}</span>
                  </div>
                  <p className="text-xs text-foreground/85"><strong>What:</strong> {op.happening}</p>
                  <p className="text-xs text-muted-foreground"><strong>Why:</strong> {op.why}</p>
                  <p className="text-xs font-semibold text-forest-900"><strong>Next step:</strong> {op.action}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-black/5 text-[10.5px]">
                    <span className="text-muted-foreground italic">{op.evidence}</span>
                    <Link href={op.href} className="font-bold text-forest-800 hover:underline inline-flex items-center gap-1">
                      {op.cta} <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {(harvestState.data ?? []).length > 0 && (
            <div className="rounded-3xl border border-border bg-card p-5 space-y-3 shadow-sm">
              <h2 className="text-base font-bold">
                {isTe ? "గత కోత వివరాలు (నమూనా)" : "Past Harvests (Sample History)"}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(harvestState.data ?? []).map((h) => (
                  <div key={h.id} className="rounded-2xl border border-border p-4 flex items-center justify-between gap-3 bg-background">
                    <div>
                      <div className="font-bold text-sm">
                        {localizeCropName(h.crop, language)} · {h.season} {h.year}
                      </div>
                      <div className="text-xs text-muted-foreground tabular-nums">
                        {h.totalQuintals} q · {formatArea(h.areaAcres, preferences.areaUnit)}
                      </div>
                    </div>
                    <div className="text-base font-bold text-forest-800 tabular-nums">
                      {formatINR(h.revenueInr)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2 — CROP PROGRESS */}
      {tab === "progress" && (
        <div className="rounded-3xl border border-border bg-card p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-foreground">
                {localizeCropName(selectedFarm?.primaryCrop, language)} — {isTe ? "పంట జీవన చక్రం" : "Crop-Specific Lifecycle"}
              </h2>
              <p className="text-xs text-muted-foreground">
                {isTe
                  ? "ఎంచుకున్న పంటకు ప్రత్యేకమైన దశలు మరియు నీటి అవసరం (Kc)."
                  : "Adapted specifically to your selected crop (never forcing paddy stages onto upland crops)."}
              </p>
            </div>
            <Badge variant="success">
              {selectedFarm?.expectedHarvestDate
                ? `Est. Harvest: ${selectedFarm.expectedHarvestDate}`
                : "Harvest date unset"}
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {lifecycle.stages.map((st, idx) => {
              const active = idx === currentStageIdx;
              const done = currentStageIdx !== -1 && idx < currentStageIdx;
              return (
                <div
                  key={st.stage}
                  className={`rounded-2xl border p-4 space-y-1.5 ${
                    active
                      ? "border-forest-600 bg-forest-50 shadow-sm"
                      : done
                      ? "border-emerald-200 bg-emerald-50/40"
                      : "border-border bg-background"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground">
                      Stage {idx + 1} · ~{st.daysTypical}d
                    </span>
                    {active && <Badge variant="success" className="text-[9.5px]">Current</Badge>}
                    {done && <CheckCircle2 className="h-4 w-4 text-emerald-700" />}
                  </div>
                  <div className="font-bold text-sm text-foreground">
                    {isTe ? st.labelTe : st.labelEn}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Water factor Kc: <strong>{st.kc}</strong>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            Safe post-harvest moisture guideline for {lifecycle.displayName}:{" "}
            <strong>≤ {lifecycle.safeStorageMoisturePct}%</strong>. Always verify physiological maturity in the field before harvesting.
          </p>
        </div>
      )}

      {/* TAB 3 — HARVEST & POST-HARVEST STORAGE (Unified!) */}
      {tab === "harvest" && (
        <div className="space-y-4">
          <DataNotice tone="info">
            Do not declare a crop harvest-ready from a yield range alone. Confirm field maturity, weather dryness, and grain moisture ≤ <strong>{lifecycle.safeStorageMoisturePct}%</strong> before sealing storage bags.
          </DataNotice>
          <PostHarvestModule />
        </div>
      )}

      {/* TAB 4 — FINANCIAL OUTCOME */}
      {tab === "finance" && (
        <div className="rounded-3xl border border-border bg-card p-6 shadow-sm space-y-5">
          <div>
            <h2 className="text-lg font-bold text-foreground">
              {isTe ? "కోత ఆర్థిక ఫలిత అంచనా" : "Transparent Harvest Financial Outcome"}
            </h2>
            <p className="text-xs text-muted-foreground">
              Midpoint reference output ({estMid} q) combined with your recorded Farm Economics ledger expenses and your own editable cost/price assumptions.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <label className="space-y-1 font-semibold">
              <span>Expected Price (₹ / quintal)</span>
              <Input type="number" value={expectedPricePerQ} onChange={(e) => setExpectedPricePerQ(e.target.value)} />
            </label>
            <label className="space-y-1 font-semibold">
              <span>Harvesting Cost (₹)</span>
              <Input type="number" value={harvestCostInr} onChange={(e) => setHarvestCostInr(e.target.value)} />
            </label>
            <label className="space-y-1 font-semibold">
              <span>Storage & Transport (₹)</span>
              <Input type="number" value={transportStorageInr} onChange={(e) => setTransportStorageInr(e.target.value)} />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
              <div className="text-[11px] font-semibold text-emerald-900/75">Est. Selling Value ({estMid} q)</div>
              <div className="text-2xl font-bold text-emerald-950 tabular-nums mt-1">{formatINR(estGrossRevenue)}</div>
            </div>
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4">
              <div className="text-[11px] font-semibold text-amber-900/75">Total Costs (Ledger + Est.)</div>
              <div className="text-2xl font-bold text-amber-950 tabular-nums mt-1">{formatINR(estTotalCost)}</div>
              <div className="text-[10px] text-amber-900/70 mt-0.5">Recorded ledger expenses: {formatINR(recordedExpenses)}</div>
            </div>
            <div className={`rounded-2xl border p-4 ${estNetReturn >= 0 ? "bg-forest-50 border-forest-300" : "bg-red-50 border-red-200"}`}>
              <div className="text-[11px] font-semibold text-muted-foreground">Est. Net Realization</div>
              <div className="text-2xl font-bold tabular-nums mt-1 text-foreground">{formatINR(estNetReturn)}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>Indicative arithmetic estimate only — verify live mandi auction rates before selling.</span>
            <Link href="/market-intelligence" className="font-bold text-forest-800 hover:underline inline-flex items-center gap-1">
              Compare in Markets & Selling <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
