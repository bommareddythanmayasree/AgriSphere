"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import maplibregl, { Map as MapLibreMap } from "maplibre-gl";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Crosshair,
  Loader2,
  MapPin,
  Search,
  Trash2,
  Undo2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFarmContext } from "@/hooks";
import { formatArea } from "@/lib/format";
import { calculatePolygonAreaAcres, getPolygonCentroid, toClosedGeoJsonRing } from "@/lib/geo";
import { GLOBAL_REGIONS } from "@/lib/regions";
import { GeoPoint, IrrigationType, SoilType } from "@/types";

interface AddMyFarmModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

interface SearchHit {
  displayName: string;
  lat: number;
  lng: number;
  country?: string;
  state?: string;
}

export function AddMyFarmModal({ open, onOpenChange, onSuccess }: AddMyFarmModalProps) {
  const { createFarm, preferences, language } = useFarmContext();
  const isTe = language === "te";

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Details
  const [farmName, setFarmName] = useState("");
  const [countryCode, setCountryCode] = useState("IN");
  const [stateName, setStateName] = useState("");
  const [district, setDistrict] = useState("");
  const [village, setVillage] = useState("");

  // Step 2: Location (NO fake city center assigned automatically!)
  const [center, setCenter] = useState<GeoPoint | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [locMsg, setLocMsg] = useState<string | null>(null);

  // Step 3: Boundary or Manual Area
  const [boundaryPts, setBoundaryPts] = useState<GeoPoint[]>([]);
  const [manualArea, setManualArea] = useState("");
  const [areaUnit, setAreaUnit] = useState<"acres" | "hectares">(preferences.areaUnit);

  // Step 4: Crop & Save
  const [primaryCrop, setPrimaryCrop] = useState("Cotton");
  const [sowingDate, setSowingDate] = useState("");
  const [soilType, setSoilType] = useState<SoilType>("Black Cotton (Regur)");
  const [irrigation, setIrrigation] = useState<IrrigationType>("Drip");

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const drawnAcres = useMemo(() => calculatePolygonAreaAcres(boundaryPts), [boundaryPts]);

  useEffect(() => {
    if (!open) {
      setStep(1);
      setError(null);
      setLocMsg(null);
      setSearchHits([]);
    }
  }, [open]);

  // Initialize interactive satellite picker map on Steps 2 & 3
  useEffect(() => {
    if (!open || (step !== 2 && step !== 3) || !mapContainerRef.current) return;

    const region = GLOBAL_REGIONS.find((r) => r.code === countryCode) ?? GLOBAL_REGIONS[0];
    const startCenter = center ?? { lng: region.defaultCenter.lng, lat: region.defaultCenter.lat };
    const startZoom = center ? 16 : 5;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: {
        version: 8,
        sources: {
          "esri-sat": {
            type: "raster",
            tiles: [
              "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
          },
        },
        layers: [{ id: "sat", type: "raster", source: "esri-sat" }],
      },
      center: [startCenter.lng, startCenter.lat],
      zoom: startZoom,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    map.on("load", () => {
      map.addSource("draft-poly", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "draft-fill",
        type: "fill",
        source: "draft-poly",
        paint: { "fill-color": "#38a169", "fill-opacity": 0.28 },
      });
      map.addLayer({
        id: "draft-line",
        type: "line",
        source: "draft-poly",
        paint: { "line-color": "#bbf7d0", "line-width": 3 },
      });
    });

    map.on("click", (e) => {
      const pt = {
        lng: Number(e.lngLat.lng.toFixed(6)),
        lat: Number(e.lngLat.lat.toFixed(6)),
      };
      if (step === 2) {
        setCenter(pt);
        setLocMsg(
          isTe
            ? `స్థానం ఎంచుకోబడింది: ${pt.lat.toFixed(4)}°N, ${pt.lng.toFixed(4)}°E`
            : `Farm point set: ${pt.lat.toFixed(4)}°N, ${pt.lng.toFixed(4)}°E`
        );
      } else if (step === 3) {
        setBoundaryPts((prev) => [...prev, pt]);
      }
    });

    mapRef.current = map;
    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, step, countryCode]);

  // Update markers & polygon draft on map
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (step === 2 && center) {
      const pin = document.createElement("div");
      pin.className = "h-5 w-5 rounded-full border-2 border-white bg-forest-600 shadow-lg ring-4 ring-forest-400/40";
      markersRef.current.push(
        new maplibregl.Marker({ element: pin }).setLngLat([center.lng, center.lat]).addTo(map)
      );
    }

    if (step === 3) {
      boundaryPts.forEach((pt, i) => {
        const el = document.createElement("div");
        el.className =
          "flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-forest-800 text-[10px] font-bold text-white shadow";
        el.textContent = String(i + 1);
        markersRef.current.push(
          new maplibregl.Marker({ element: el }).setLngLat([pt.lng, pt.lat]).addTo(map)
        );
      });

      const src = map.getSource("draft-poly") as maplibregl.GeoJSONSource | undefined;
      if (src) {
        const ring = toClosedGeoJsonRing(boundaryPts);
        src.setData({
          type: "FeatureCollection",
          features:
            ring.length >= 4
              ? [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } }]
              : [],
        });
      }
    }
  }, [center, boundaryPts, step]);

  async function handleSearch() {
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    setLocMsg(null);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(searchQuery.trim())}`);
      const data = await res.json();
      if (!res.ok || (data.results ?? []).length === 0) {
        setLocMsg(data.error ?? "No matching place found. Try village + district or use GPS.");
        setSearchHits([]);
      } else {
        setSearchHits(data.results);
      }
    } catch {
      setLocMsg("Place search unavailable offline. Use GPS or tap the map manually.");
    } finally {
      setSearching(false);
    }
  }

  function pickHit(hit: SearchHit) {
    const pt = { lat: Number(hit.lat.toFixed(6)), lng: Number(hit.lng.toFixed(6)) };
    setCenter(pt);
    setSearchHits([]);
    setLocMsg(`Centered on ${hit.displayName.split(",").slice(0, 2).join(", ")}. Tap exact farm spot if needed.`);
    mapRef.current?.flyTo({ center: [pt.lng, pt.lat], zoom: 16, duration: 700 });
  }

  function handleGps() {
    if (!("geolocation" in navigator)) {
      setLocMsg("GPS is not supported in this browser. Use Search or tap the map.");
      return;
    }
    setLocMsg(isTe ? "GPS అనుమతి అడుగుతున్నాము..." : "Requesting device location permission...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setCenter(pt);
        setLocMsg(isTe ? "మీ GPS స్థానం కనుగొనబడింది!" : "GPS location captured! Zoom in to confirm your field.");
        mapRef.current?.flyTo({ center: [pt.lng, pt.lat], zoom: 17, duration: 700 });
      },
      () => {
        setLocMsg(
          isTe
            ? "GPS అనుమతి లభించలేదు. శోధన లేదా మ్యాప్ ద్వారా స్థానాన్ని ఎంచుకోండి."
            : "Location permission denied. Search your village or tap the satellite map manually."
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  async function handleFinish() {
    setError(null);
    if (!center) {
      setError("Please select your farm location first (Step 2).");
      return;
    }
    const finalBoundary = boundaryPts.length >= 3 ? boundaryPts : [];
    const manualNum = Number(manualArea);
    const manualAcres =
      manualNum > 0 ? (areaUnit === "hectares" ? manualNum * 2.47105 : manualNum) : 0;
    const finalAreaAcres =
      finalBoundary.length >= 3 ? drawnAcres : Number(manualAcres.toFixed(2));
    const finalCenter = finalBoundary.length >= 3 ? getPolygonCentroid(finalBoundary) : center;

    setSaving(true);
    try {
      await createFarm({
        name: farmName.trim() || `${village || district || "My"} Farm`,
        countryCode,
        village: village.trim() || district.trim() || "Unspecified",
        district: district.trim() || "Unspecified",
        state: stateName.trim() || "Unspecified",
        soilType,
        primaryIrrigation: irrigation,
        waterSource: irrigation,
        center: finalCenter,
        boundary: finalBoundary,
        boundarySource: finalBoundary.length >= 3 ? "drawn" : finalAreaAcres > 0 ? "manual_area" : "none",
        totalAreaAcres: finalAreaAcres,
        primaryCrop: primaryCrop.trim() || undefined,
        sowingDate: sowingDate || undefined,
        growthStage: sowingDate ? "Sowing" : undefined,
        cropCondition: "Healthy",
      });
      onOpenChange(false);
      onSuccess?.();
    } finally {
      setSaving(false);
    }
  }

  const finalDisplayArea =
    boundaryPts.length >= 3
      ? formatArea(drawnAcres, areaUnit)
      : Number(manualArea) > 0
      ? `${manualArea} ${areaUnit}`
      : isTe ? "ఇంకా నమోదు కాలేదు" : "Not set yet";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-5 sm:p-6">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <DialogTitle className="text-xl font-bold">
              {isTe ? "నా పొలం జోడించండి" : "Add My Farm"}
            </DialogTitle>
            <Badge variant="secondary">Step {step} / 4</Badge>
          </div>
          <DialogDescription>
            {isTe
              ? "మీ అసలు పొలాన్ని మ్యాప్‌లో ఎంచుకోండి. మేము ఎప్పుడూ ఊహించి సరిహద్దు గీయము."
              : "Locate and outline your real farm. We never auto-divide land or invent coordinates."}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
            {error}
          </div>
        )}

        {/* Step 1: Farm identity & region */}
        {step === 1 && (
          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label>{isTe ? "పొలం పేరు (ఐచ్ఛికం)" : "Farm Name (optional)"}</Label>
              <Input
                value={farmName}
                onChange={(e) => setFarmName(e.target.value)}
                placeholder="e.g. Green Valley Plot"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{isTe ? "దేశం" : "Country"}</Label>
                <select
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
                >
                  {GLOBAL_REGIONS.map((r) => (
                    <option key={r.code} value={r.code}>{r.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>{isTe ? "రాష్ట్రం" : "State / Region"}</Label>
                <Input value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="e.g. Telangana / Iowa" />
              </div>
              <div className="space-y-1.5">
                <Label>{isTe ? "జిల్లా" : "District / County"}</Label>
                <Input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="e.g. Guntur" />
              </div>
              <div className="space-y-1.5">
                <Label>{isTe ? "గ్రామం" : "Village / Town"}</Label>
                <Input value={village} onChange={(e) => setVillage(e.target.value)} placeholder="Optional" />
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Locate real farm (GPS / Search / Manual Tap) */}
        {step === 2 && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <div className="flex flex-1 gap-1.5 min-w-[200px]">
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), void handleSearch())}
                  placeholder={isTe ? "గ్రామం లేదా పట్టణం వెతకండి..." : "Search village, town, or address..."}
                />
                <Button type="button" variant="secondary" onClick={() => void handleSearch()} disabled={searching}>
                  {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                </Button>
              </div>
              <Button type="button" variant="outline" onClick={handleGps} className="font-semibold">
                <Crosshair className="h-4 w-4 text-forest-700" />
                {isTe ? "నా GPS" : "Use My GPS"}
              </Button>
            </div>

            {searchHits.length > 0 && (
              <div className="rounded-xl border border-border bg-card divide-y divide-border/70 max-h-36 overflow-y-auto">
                {searchHits.map((h, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => pickHit(h)}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-sage-50 flex items-start gap-2"
                  >
                    <MapPin className="h-3.5 w-3.5 mt-0.5 text-forest-700 shrink-0" />
                    <span className="truncate">{h.displayName}</span>
                  </button>
                ))}
              </div>
            )}

            {locMsg && (
              <div className="rounded-lg bg-sage-50 border border-sage-200 px-3 py-2 text-xs text-sage-900">
                {locMsg}
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              {isTe
                ? "శాటిలైట్ మ్యాప్‌లో మీ పొలం స్థలంపై నొక్కండి:"
                : "Zoom in on satellite view and tap directly on your farm:"}
            </p>
            <div ref={mapContainerRef} className="h-[270px] w-full rounded-xl overflow-hidden border border-border bg-sage-100" />
          </div>
        )}

        {/* Step 3: Draw actual boundary OR manual area */}
        {step === 3 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-foreground">
                {isTe
                  ? `మీ పొలం మూలలను నొక్కండి (${boundaryPts.length} గుర్తులు · ${formatArea(drawnAcres, areaUnit)})`
                  : `Tap corners of your real farm (${boundaryPts.length} pts · ${formatArea(drawnAcres, areaUnit)})`}
              </span>
              <div className="flex gap-1.5">
                <Button type="button" variant="outline" size="sm" onClick={() => setBoundaryPts((p) => p.slice(0, -1))} disabled={boundaryPts.length === 0}>
                  <Undo2 className="h-3.5 w-3.5" /> Undo
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setBoundaryPts([])}>
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </Button>
              </div>
            </div>

            <div ref={mapContainerRef} className="h-[250px] w-full rounded-xl overflow-hidden border border-border bg-sage-100" />

            <div className="rounded-xl border border-border bg-muted/40 p-3 flex flex-wrap items-center gap-3 text-xs">
              <span className="font-medium text-muted-foreground">
                {isTe ? "లేదా విస్తీర్ణాన్ని నేరుగా నమోదు చేయండి:" : "Or enter area manually if you skip drawing:"}
              </span>
              <Input
                type="number"
                step="0.1"
                min="0"
                value={manualArea}
                onChange={(e) => setManualArea(e.target.value)}
                placeholder="e.g. 4.5"
                className="w-24 h-8 bg-card"
              />
              <select
                value={areaUnit}
                onChange={(e) => setAreaUnit(e.target.value as "acres" | "hectares")}
                className="h-8 rounded-md border border-input bg-card px-2 text-xs"
              >
                <option value="acres">acres</option>
                <option value="hectares">hectares</option>
              </select>
            </div>
          </div>
        )}

        {/* Step 4: Optional Crop & Confirm */}
        {step === 4 && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-forest-200 bg-forest-50/70 p-4 text-xs space-y-1">
              <div className="font-bold text-sm text-forest-950">
                {farmName.trim() || `${village || district || "My"} Farm`}
              </div>
              <div className="text-forest-800">
                {[village, district, stateName].filter(Boolean).join(", ") || "Location set on map"} ·{" "}
                {center ? `${center.lat.toFixed(4)}°N, ${center.lng.toFixed(4)}°E` : "No point"}
              </div>
              <div className="font-semibold text-forest-900">
                Area: {finalDisplayArea} ({boundaryPts.length >= 3 ? "Drawn boundary" : "Manual / unset"})
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>{isTe ? "ప్రధాన పంట" : "Main Crop (optional)"}</Label>
                <Input value={primaryCrop} onChange={(e) => setPrimaryCrop(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>{isTe ? "విత్తిన తేదీ" : "Sowing Date (optional)"}</Label>
                <Input type="date" value={sowingDate} onChange={(e) => setSowingDate(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>{isTe ? "నేల రకం" : "Soil Type"}</Label>
                <select
                  value={soilType}
                  onChange={(e) => setSoilType(e.target.value as SoilType)}
                  className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
                >
                  <option>Black Cotton (Regur)</option>
                  <option>Alluvial</option>
                  <option>Red Loamy</option>
                  <option>Sandy Loam</option>
                  <option>Clay Loam</option>
                  <option>Laterite</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>{isTe ? "నీటి వసతి" : "Irrigation"}</Label>
                <select
                  value={irrigation}
                  onChange={(e) => setIrrigation(e.target.value as IrrigationType)}
                  className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
                >
                  <option>Drip</option>
                  <option>Sprinkler</option>
                  <option>Canal Flood</option>
                  <option>Borewell</option>
                  <option>Rainfed</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Footer nav */}
        <div className="flex items-center justify-between pt-3 border-t border-border">
          <Button
            type="button"
            variant="ghost"
            onClick={() => (step === 1 ? onOpenChange(false) : setStep((s) => (s - 1) as 1 | 2 | 3 | 4))}
          >
            <ArrowLeft className="h-4 w-4" />
            {step === 1 ? (isTe ? "రద్దు" : "Cancel") : isTe ? "వెనక్కి" : "Back"}
          </Button>

          {step < 4 ? (
            <Button
              type="button"
              className="rounded-full font-bold px-6"
              disabled={step === 2 && !center}
              onClick={() => {
                setError(null);
                setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
              }}
            >
              {isTe ? "తదుపరి" : "Next"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              className="rounded-full font-bold px-6"
              disabled={saving}
              onClick={() => void handleFinish()}
            >
              <Check className="h-4 w-4" />
              {saving ? "Saving..." : isTe ? "పొలం భద్రపరచండి" : "Save My Farm"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
