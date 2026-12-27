"use client";

import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, Package, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAsyncData, useFarmContext } from "@/hooks";
import { getCropLifecycle } from "@/lib/agronomy/engine";
import { formatDateShort } from "@/lib/format";
import { getCopy, localizeCropName } from "@/lib/i18n";
import { soilService } from "@/services";
import { StorageBatch } from "@/types";

export function PostHarvestModule() {
  const { selectedFarm, language } = useFarmContext();
  const copy = getCopy(language);
  const batchesState = useAsyncData(
    () => soilService.listStorageBatches(selectedFarm?.id),
    [selectedFarm?.id]
  );

  const [cropName, setCropName] = useState(selectedFarm?.primaryCrop ?? "Cotton");
  const [qty, setQty] = useState("10");
  const [moisture, setMoisture] = useState("11");
  const [storageType, setStorageType] = useState<StorageBatch["storageType"]>("Jute Bags");

  const lifecycle = getCropLifecycle(cropName);
  const safeMax = lifecycle.safeStorageMoisturePct;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarm) return;
    await soilService.saveStorageBatch({
      farmId: selectedFarm.id,
      cropName: cropName.trim() || "Crop",
      quantityQuintals: Math.max(0.5, Number(qty) || 1),
      harvestDate: new Date().toISOString().slice(0, 10),
      moisturePct: Number(moisture) || safeMax,
      storageType,
      targetMaxMoisturePct: safeMax,
    });
    batchesState.setData(await soilService.listStorageBatches(selectedFarm.id));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
          {language === "te" ? "కోత తర్వాత & నిల్వ" : "Post-Harvest & Storage"}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {language === "te"
            ? "పంట చెడిపోకుండా తేమను పరిశీలించి సురక్షితంగా నిల్వ చేయండి."
            : "Check safe grain moisture limits and track stored harvest lots."}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={handleSave} className="lg:col-span-5 rounded-3xl border border-border bg-card p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Package className="h-5 w-5 text-earth-700" />
            {language === "te" ? "కొత్త నిల్వ నమోదు" : "Log Stored Batch"}
          </h2>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>{language === "te" ? "పంట" : "Crop"}</Label>
              <Input value={cropName} onChange={(e) => setCropName(e.target.value)} />
              <span className="text-[11px] text-muted-foreground">
                {language === "te" ? `సురక్షిత తేమ లక్ష్యం: ≤ ${safeMax}%` : `Safe moisture guideline: ≤ ${safeMax}%`}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>{language === "te" ? "పరిమాణం (క్వింటాళ్లు)" : "Quantity (q)"}</Label>
                <Input type="number" step="0.5" value={qty} onChange={(e) => setQty(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>{language === "te" ? "తేమ (%)" : "Moisture (%)"}</Label>
                <Input type="number" step="0.5" value={moisture} onChange={(e) => setMoisture(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>{language === "te" ? "నిల్వ పద్ధతి" : "Storage Method"}</Label>
              <select
                value={storageType}
                onChange={(e) => setStorageType(e.target.value as StorageBatch["storageType"])}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
              >
                <option value="Jute Bags">Jute Bags</option>
                <option value="Hermetic Bags">Hermetic Bags (airtight)</option>
                <option value="Metal Bin">Metal Bin</option>
                <option value="Cold Storage">Cold Storage</option>
                <option value="Open Shed">Open Shed</option>
              </select>
            </div>
          </div>
          <Button type="submit" size="lg" className="w-full rounded-full font-bold">
            <Plus className="h-5 w-5" />
            {copy.common.save}
          </Button>
        </form>

        <div className="lg:col-span-7 rounded-3xl border border-border bg-card p-6 shadow-sm space-y-3">
          <h2 className="text-lg font-bold">
            {language === "te" ? "నిల్వ చేసిన పంటలు" : "Stored Harvest Lots"}
          </h2>
          {(batchesState.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {language === "te" ? "ఇంకా నిల్వ వివరాలు లేవు." : "No harvest batches logged yet."}
            </p>
          ) : (
            <div className="space-y-3">
              {(batchesState.data ?? []).map((b) => {
                const risky = b.moisturePct > b.targetMaxMoisturePct;
                return (
                  <div
                    key={b.id}
                    className={`rounded-2xl border-2 p-4 flex flex-wrap items-center justify-between gap-3 ${
                      risky ? "border-amber-300 bg-amber-50/75" : "border-forest-200 bg-forest-50/60"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-base">
                          {localizeCropName(b.cropName, language)} · {b.quantityQuintals} q
                        </span>
                        <Badge variant={risky ? "warning" : "success"}>
                          {risky ? <AlertTriangle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                          {risky
                            ? language === "te" ? "మరింత ఆరబెట్టండి" : "Dry before sealing"
                            : language === "te" ? "సురక్షితం" : "Safe moisture"}
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {b.storageType} · {formatDateShort(b.harvestDate)} · {b.moisturePct}% (target ≤ {b.targetMaxMoisturePct}%)
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={async () => {
                        await soilService.deleteStorageBatch(b.id);
                        batchesState.setData(await soilService.listStorageBatches(selectedFarm?.id));
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
