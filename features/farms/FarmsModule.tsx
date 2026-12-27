"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { MapPin, PencilLine, Plus, Sprout, Trash2 } from "lucide-react";
import { AddMyFarmModal } from "@/components/farms/AddMyFarmModal";
import { CropIllustration, CropLifecycleBar } from "@/components/visual/CropVisuals";
import { DataNotice } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFarmContext } from "@/hooks";
import { INDIAN_STATES } from "@/lib/constants";
import { formatArea } from "@/lib/format";
import { getCopy, localizeCropName } from "@/lib/i18n";
import { CropCondition, GrowthStage, IrrigationType, SoilType } from "@/types";

const FarmBoundaryMap = dynamic(
  () => import("@/components/spatial/FarmBoundaryMap").then((m) => m.FarmBoundaryMap),
  { ssr: false, loading: () => <div className="h-[400px] rounded-2xl bg-sage-50 animate-pulse" /> }
);

const STAGES: GrowthStage[] = ["Sowing", "Germination", "Vegetative", "Flowering", "Grain Filling", "Harvest"];
const SOILS: SoilType[] = ["Black Cotton (Regur)", "Alluvial", "Red Loamy", "Sandy Loam", "Clay Loam", "Laterite"];
const IRRIGATIONS: IrrigationType[] = ["Drip", "Sprinkler", "Canal Flood", "Borewell", "Rainfed"];

export function FarmsModule() {
  const {
    farms,
    selectedFarm,
    selectedFarmId,
    preferences,
    language,
    selectFarm,
    createFarm,
    updateFarm,
    updateFarmBoundary,
    addFieldPlot,
    deleteFieldPlot,
    deleteFarm,
  } = useFarmContext();

  const copy = getCopy(language);

  const [newFarmOpen, setNewFarmOpen] = useState(false);
  const [editCropOpen, setEditCropOpen] = useState(false);
  const [addFieldOpen, setAddFieldOpen] = useState(false);
  const [error, setError] = useState("");

  // New farm (starts with EMPTY boundary — never fabricates one!)
  const [farmName, setFarmName] = useState("");
  const [village, setVillage] = useState("");
  const [district, setDistrict] = useState("");
  const [stateName, setStateName] = useState<string>("Andhra Pradesh");
  const [soilType, setSoilType] = useState<SoilType>("Black Cotton (Regur)");
  const [irrigation, setIrrigation] = useState<IrrigationType>("Drip");
  const [primaryCrop, setPrimaryCrop] = useState("Cotton");
  const [sowingDate, setSowingDate] = useState("");

  // Edit active farm crop
  const [editCrop, setEditCrop] = useState(selectedFarm?.primaryCrop ?? "");
  const [editSowing, setEditSowing] = useState(selectedFarm?.sowingDate ?? "");
  const [editHarvest, setEditHarvest] = useState(selectedFarm?.expectedHarvestDate ?? "");
  const [editStage, setEditStage] = useState<GrowthStage>(selectedFarm?.growthStage ?? "Sowing");
  const [editCond, setEditCond] = useState<CropCondition>(selectedFarm?.cropCondition ?? "Healthy");

  // Optional farmer-defined sub-field
  const [fldName, setFldName] = useState("");
  const [fldCrop, setFldCrop] = useState("");
  const [fldArea, setFldArea] = useState("1.5");

  async function handleCreateFarm(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!farmName.trim() || !district.trim()) {
      setError(language === "te" ? "దయచేసి పొలం పేరు మరియు జిల్లా నమోదు చేయండి." : "Please enter farm name and district.");
      return;
    }

    await createFarm({
      name: farmName.trim(),
      village: village.trim() || district.trim(),
      district: district.trim(),
      state: stateName,
      totalAreaAcres: 0,
      soilType,
      primaryIrrigation: irrigation,
      waterSource: irrigation,
      center: { lng: 80.620794, lat: 16.39785 },
      boundary: [], // Never fabricate a boundary! Farmer draws the real one.
      primaryCrop: primaryCrop.trim() || undefined,
      sowingDate: sowingDate || undefined,
      growthStage: sowingDate ? "Sowing" : undefined,
      cropCondition: "Healthy",
    });

    setFarmName("");
    setVillage("");
    setDistrict("");
    setSowingDate("");
    setNewFarmOpen(false);
  }

  async function handleSaveCrop(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarm) return;
    await updateFarm(selectedFarm.id, {
      primaryCrop: editCrop.trim() || undefined,
      sowingDate: editSowing || undefined,
      expectedHarvestDate: editHarvest || undefined,
      growthStage: editStage,
      cropCondition: editCond,
    });
    setEditCropOpen(false);
  }

  async function handleAddOptionalField(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarm || !fldName.trim()) return;
    await addFieldPlot(selectedFarm.id, {
      name: fldName.trim(),
      areaAcres: Math.max(0.1, Number(fldArea) || 1),
      cropName: fldCrop.trim() || selectedFarm.primaryCrop || "Crop",
      variety: "Farmer entry",
      season: selectedFarm.season ?? "Rabi",
      sowingDate: selectedFarm.sowingDate ?? "",
      expectedHarvestDate: selectedFarm.expectedHarvestDate ?? "",
      growthStage: selectedFarm.growthStage ?? "Sowing",
      stageProgress: 30,
      condition: selectedFarm.cropCondition ?? "Healthy",
      soilMoisturePct: selectedFarm.waterStatusPct ?? 60,
      irrigationType: selectedFarm.primaryIrrigation,
      boundary: [], // Never auto-split polygon!
    });
    setFldName("");
    setFldCrop("");
    setAddFieldOpen(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {copy.nav.farm}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {language === "te"
              ? "మీ అసలు పొలం సరిహద్దును మ్యాప్‌లో గీయండి లేదా మార్చండి. మేము భూమిని ఎప్పుడూ విభజించము."
              : "Draw or edit your actual farm boundary. We never auto-divide or invent plots."}
          </p>
        </div>

        <Button size="lg" className="rounded-full font-bold px-5" onClick={() => setNewFarmOpen(true)}>
          <Plus className="h-5 w-5" />
          {language === "te" ? "కొత్త పొలం" : "Add My Farm"}
        </Button>
        <AddMyFarmModal open={newFarmOpen} onOpenChange={setNewFarmOpen} />
      </div>

      {/* Farm switcher cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {farms.map((farm) => {
          const active = farm.id === selectedFarmId;
          return (
            <button
              key={farm.id}
              type="button"
              onClick={() => selectFarm(farm.id)}
              className={`text-left rounded-3xl border-2 p-4 transition-all flex items-center gap-3.5 ${
                active
                  ? "border-forest-700 bg-forest-50 shadow-sm"
                  : "border-border bg-card hover:border-sage-300"
              }`}
            >
              <CropIllustration cropName={farm.primaryCrop} className="h-14 w-14 shrink-0" />
              <div className="min-w-0 flex-1">
                <h2 className="font-bold text-base text-foreground truncate">{farm.name}</h2>
                <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5 truncate">
                  <MapPin className="h-3 w-3 shrink-0" />
                  {farm.village}, {farm.district}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <Badge variant={active ? "default" : "secondary"}>
                    {localizeCropName(farm.primaryCrop, language)}
                  </Badge>
                  {farm.archived && (
                    <Badge variant="warning">Archived</Badge>
                  )}
                  <Badge variant="outline">
                    {farm.boundary.length >= 3
                      ? formatArea(farm.totalAreaAcres, preferences.areaUnit)
                      : language === "te" ? "సరిహద్దు గీయాలి" : "No boundary yet"}
                  </Badge>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {selectedFarm && (
        <div className="space-y-6">
          {/* Actual 2D boundary map */}
          <div className="rounded-3xl border border-border bg-card p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-foreground">
                {selectedFarm.name} — {language === "te" ? "అసలు సరిహద్దు" : "Actual Boundary"}
              </h2>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full font-semibold"
                  onClick={async () => {
                    await updateFarm(selectedFarm.id, {
                      archived: !selectedFarm.archived,
                      archivedAt: !selectedFarm.archived ? new Date().toISOString() : undefined,
                    });
                  }}
                >
                  {selectedFarm.archived
                    ? language === "te" ? "పునరుద్ధరించు" : "Restore"
                    : language === "te" ? "ఆర్కైవ్" : "Archive"}
                </Button>
                <Dialog
                  open={editCropOpen}
                  onOpenChange={(open) => {
                    if (open) {
                      setEditCrop(selectedFarm.primaryCrop ?? "");
                      setEditSowing(selectedFarm.sowingDate ?? "");
                      setEditHarvest(selectedFarm.expectedHarvestDate ?? "");
                      setEditStage(selectedFarm.growthStage ?? "Sowing");
                      setEditCond(selectedFarm.cropCondition ?? "Healthy");
                    }
                    setEditCropOpen(open);
                  }}
                >
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm" className="rounded-full font-semibold">
                      <PencilLine className="h-4 w-4" />
                      {language === "te" ? "పంట వివరాలు" : "Edit Crop"}
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>{language === "te" ? "పంట వివరాలు మార్చండి" : "Update Crop Details"}</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleSaveCrop} className="space-y-3.5">
                      <div className="space-y-1.5">
                        <Label>{language === "te" ? "పంట పేరు" : "Crop Name"}</Label>
                        <Input value={editCrop} onChange={(e) => setEditCrop(e.target.value)} />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label>{language === "te" ? "విత్తిన తేదీ" : "Sowing Date"}</Label>
                          <Input type="date" value={editSowing} onChange={(e) => setEditSowing(e.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                          <Label>{language === "te" ? "అంచనా కోత" : "Harvest Date"}</Label>
                          <Input type="date" value={editHarvest} onChange={(e) => setEditHarvest(e.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                          <Label>{language === "te" ? "దశ" : "Stage"}</Label>
                          <Select value={editStage} onValueChange={(v) => setEditStage(v as GrowthStage)}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {STAGES.map((s) => <SelectItem key={s} value={s}>{copy.stages[s]}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label>{language === "te" ? "పరిస్థితి" : "Condition"}</Label>
                          <Select value={editCond} onValueChange={(v) => setEditCond(v as CropCondition)}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Healthy">{copy.common.good}</SelectItem>
                              <SelectItem value="Watch">{copy.common.attention}</SelectItem>
                              <SelectItem value="Stress">{copy.common.critical}</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setEditCropOpen(false)}>{copy.common.cancel}</Button>
                        <Button type="submit">{copy.common.save}</Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>

                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-full text-destructive hover:bg-red-50"
                  onClick={() => void deleteFarm(selectedFarm.id)}
                  aria-label="Delete farm"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <FarmBoundaryMap
              farm={selectedFarm}
              language={language}
              heightClass="h-[400px]"
              enableTilesDefault={preferences.enableMapBasemapTiles}
              areaUnit={preferences.areaUnit}
              onSaveBoundary={async (boundary, area, center) => {
                await updateFarmBoundary(selectedFarm.id, boundary, area, center);
              }}
            />

            {selectedFarm.sowingDate && selectedFarm.growthStage && (
              <div className="pt-3 border-t border-border/70">
                <h3 className="text-sm font-bold text-foreground mb-3">{copy.home.lifecycleTitle}</h3>
                <CropLifecycleBar currentStage={selectedFarm.growthStage} cropName={selectedFarm.primaryCrop} language={language} />
              </div>
            )}
          </div>

          {/* Optional farmer-defined sub-fields (ONLY when farmer explicitly adds them) */}
          <div className="rounded-3xl border border-border bg-card p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-foreground">
                  {language === "te" ? "విభాగాలు (ఐచ్ఛికం)" : "Separate Fields (Optional)"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {language === "te"
                    ? "మీరు ఒకే పొలంలో వేర్వేరు పంటలు వేస్తే మాత్రమే ఇక్కడ జోడించండి."
                    : "Only add separate fields if you personally grow different crops in parts of this farm."}
                </p>
              </div>
              <Dialog open={addFieldOpen} onOpenChange={setAddFieldOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="rounded-full font-semibold">
                    <Plus className="h-4 w-4" />
                    {language === "te" ? "విభాగం జోడించండి" : "Add Field"}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{language === "te" ? "కొత్త విభాగం జోడించండి" : "Add a Separate Field"}</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleAddOptionalField} className="space-y-3.5">
                    <div className="space-y-1.5">
                      <Label>{language === "te" ? "పేరు" : "Field Name"}</Label>
                      <Input value={fldName} onChange={(e) => setFldName(e.target.value)} placeholder="e.g. Borewell Side" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>{language === "te" ? "పంట" : "Crop"}</Label>
                        <Input value={fldCrop} onChange={(e) => setFldCrop(e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>{language === "te" ? "విస్తీర్ణం (ఎకరాలు)" : "Area (acres)"}</Label>
                        <Input type="number" step="0.1" value={fldArea} onChange={(e) => setFldArea(e.target.value)} />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setAddFieldOpen(false)}>{copy.common.cancel}</Button>
                      <Button type="submit">{copy.common.add}</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            {selectedFarm.fields.length === 0 ? (
              <div className="rounded-2xl bg-sage-50/70 border border-sage-200 p-4 text-sm text-sage-900">
                {language === "te"
                  ? "మీ పొలం ప్రస్తుతం ఒకే యూనిట్‌గా చూపబడుతోంది. ప్రత్యేక విభాగాలు అవసరం లేదు."
                  : "Your farm is currently tracked as one unified piece of land — no automatic divisions created."}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selectedFarm.fields.map((f) => (
                  <div key={f.id} className="rounded-2xl border border-border p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Sprout className="h-5 w-5 text-forest-700" />
                      <div>
                        <div className="font-bold text-sm">{f.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {localizeCropName(f.cropName, language)} · {formatArea(f.areaAcres, preferences.areaUnit)}
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        if (window.confirm(`Remove field "${f.name}"? Farm history will remain intact.`)) {
                          void deleteFieldPlot(selectedFarm.id, f.id);
                        }
                      }}
                      aria-label="Remove field"
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
