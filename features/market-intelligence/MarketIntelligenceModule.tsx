"use client";

import React, { useState } from "react";
import { Store, TrendingDown, TrendingUp, Truck } from "lucide-react";
import { MarketplaceModule } from "@/features/marketplace/MarketplaceModule";
import { CropIllustration } from "@/components/visual/CropVisuals";
import { DataNotice } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useAsyncData, useFarmContext } from "@/hooks";
import { getCropLifecycle } from "@/lib/agronomy/engine";
import { formatINR } from "@/lib/format";
import { localizeCropName } from "@/lib/i18n";
import { referenceDataService } from "@/services";

export function MarketIntelligenceModule() {
  const { selectedFarm, language } = useFarmContext();
  const isTe = language === "te";
  const [tab, setTab] = useState<"prices" | "marketplace">("prices");
  const [transportPerQ, setTransportPerQ] = useState("180");

  const mandiState = useAsyncData(() => referenceDataService.getMandiIntelligence(), []);
  const prices = mandiState.data?.prices ?? [];
  const lifecycle = getCropLifecycle(selectedFarm?.primaryCrop);
  const acres = selectedFarm?.totalAreaAcres || 0;
  const estMidQ = Math.round(
    ((lifecycle.typicalYieldPerAcreQ[0] + lifecycle.typicalYieldPerAcreQ[1]) / 2) * acres
  );
  const transportNum = Math.max(0, Number(transportPerQ) || 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            {isTe ? "మార్కెట్లు & అమ్మకాలు" : "Markets & Selling"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {isTe
              ? "మండీ ధరల పోలిక, రవాణా తర్వాత నికర ఆదాయం మరియు వ్యవసాయ మార్కెట్‌ప్లేస్."
              : "Unified mandi price intelligence, net realization calculator, and input/produce marketplace."}
          </p>
        </div>
        <Badge variant="warning">{isTe ? "సూచన ధరలు (లైవ్ కాదు)" : "Indicative / Sample"}</Badge>
      </div>

      {/* Unified Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("prices")}
          className={`inline-flex items-center gap-2 rounded-full border-2 px-4 py-2 text-xs sm:text-sm font-bold transition ${
            tab === "prices"
              ? "border-forest-800 bg-forest-800 text-white shadow-sm"
              : "border-border bg-card text-foreground hover:border-sage-400"
          }`}
        >
          <TrendingUp className="h-4 w-4" />
          {isTe ? "మార్కెట్ ధరలు & అమ్మకం" : "Market Overview & Selling"}
        </button>
        <button
          type="button"
          onClick={() => setTab("marketplace")}
          className={`inline-flex items-center gap-2 rounded-full border-2 px-4 py-2 text-xs sm:text-sm font-bold transition ${
            tab === "marketplace"
              ? "border-forest-800 bg-forest-800 text-white shadow-sm"
              : "border-border bg-card text-foreground hover:border-sage-400"
          }`}
        >
          <Store className="h-4 w-4" />
          {isTe ? "మార్కెట్‌ప్లేస్ (కొనుగోలు & అమ్మకం)" : "Marketplace"}
        </button>
      </div>

      {tab === "prices" ? (
        <div className="space-y-5">
          <DataNotice tone="warning">
            {isTe
              ? "ఇవి నమూనా మార్కెట్ ధరలు మాత్రమే — లైవ్ మండీ ధరలు కావు. అమ్మే ముందు అధికారిక e-NAM పోర్టల్ చూడండి."
              : "Sample indicative crop rates only — NOT live mandi auction prices. Verify official e-NAM prices before selling."}
          </DataNotice>

          {/* Harvest-to-Market Net Realization Strip */}
          {selectedFarm && estMidQ > 0 && (
            <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                  <Truck className="h-4 w-4 text-emerald-700" />
                  Harvest-to-Market Transport Deduction ({localizeCropName(selectedFarm.primaryCrop, language)} · ~{estMidQ} q reference)
                </div>
                <p className="text-[11px] text-emerald-900/80">
                  Adjust expected transport & handling cost per quintal to compare estimated net realization on each market card below.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold">
                <span>₹ / q:</span>
                <Input
                  type="number"
                  value={transportPerQ}
                  onChange={(e) => setTransportPerQ(e.target.value)}
                  className="w-24 h-9 bg-white"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {prices.map((row) => {
              const netPerQ = Math.max(0, row.modalInr - transportNum);
              return (
                <div key={row.id} className="rounded-3xl border border-border bg-card p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <CropIllustration cropName={row.commodity} className="h-12 w-12" />
                      <div>
                        <h2 className="font-bold text-base">{localizeCropName(row.commodity, language)}</h2>
                        <p className="text-xs text-muted-foreground">{row.mandi}</p>
                      </div>
                    </div>
                    <Badge variant={row.changePct >= 0 ? "success" : "warning"}>
                      {row.changePct >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                      {row.changePct >= 0 ? "+" : ""}{row.changePct}%
                    </Badge>
                  </div>

                  <div className="flex items-baseline justify-between pt-2 border-t border-border/70">
                    <div className="text-2xl font-bold text-forest-900 tabular-nums">{formatINR(row.modalInr)}</div>
                    <div className="text-xs text-muted-foreground">{row.unit}</div>
                  </div>

                  <div className="rounded-xl bg-sage-50 border border-sage-200/70 px-3 py-2 text-xs flex items-center justify-between">
                    <span className="text-muted-foreground">Est. Net (after ₹{transportNum}/q)</span>
                    <strong className="text-forest-900 tabular-nums">{formatINR(netPerQ)}/q</strong>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>{row.mspInr ? `Ref. MSP: ${formatINR(row.mspInr)}` : "No MSP listed"}</span>
                    <span>Sample dataset</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <MarketplaceModule />
      )}
    </div>
  );
}
