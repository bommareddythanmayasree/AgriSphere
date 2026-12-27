"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import maplibregl, { LngLatBoundsLike, Map as MapLibreMap, StyleSpecification } from "maplibre-gl";
import {
  AlertTriangle,
  Check,
  Crosshair,
  Droplets,
  Globe2,
  MapPin,
  PencilLine,
  RotateCcw,
  ShieldCheck,
  Sprout,
  Trash2,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { calculatePolygonAreaAcres, getPolygonCentroid, toClosedGeoJsonRing } from "@/lib/geo";
import { formatArea } from "@/lib/format";
import { getCopy, localizeCropName } from "@/lib/i18n";
import { AppLanguage, Farm, GeoPoint } from "@/types";

export type BasemapMode = "satellite" | "roads" | "grid";

interface FarmBoundaryMapProps {
  farm: Farm;
  language?: AppLanguage;
  heightClass?: string;
  enableTilesDefault?: boolean;
  editable?: boolean;
  areaUnit?: "acres" | "hectares";
  showOverlays?: boolean;
  onSaveBoundary?: (boundary: GeoPoint[], areaAcres: number, center: GeoPoint) => Promise<void>;
}

function buildMapStyle(mode: BasemapMode): StyleSpecification {
  const sources: StyleSpecification["sources"] = {};
  const layers: StyleSpecification["layers"] = [
    {
      id: "bg",
      type: "background",
      paint: { "background-color": mode === "satellite" ? "#1e2a20" : "#ecf1e7" },
    },
  ];

  if (mode === "satellite") {
    sources["esri-sat"] = {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      attribution: "Tiles © Esri — World Imagery",
      maxzoom: 19,
    };
    layers.push({
      id: "sat-layer",
      type: "raster",
      source: "esri-sat",
      paint: { "raster-opacity": 1 },
    });
  } else if (mode === "roads") {
    sources["osm"] = {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors",
      maxzoom: 19,
    };
    layers.push({
      id: "osm-layer",
      type: "raster",
      source: "osm",
      paint: { "raster-opacity": 0.92 },
    });
  }

  return { version: 8, sources, layers };
}

function buildSubtleGrid(center: GeoPoint) {
  const lines: GeoJSON.Feature[] = [];
  const step = 0.0012;
  for (let i = -8; i <= 8; i++) {
    lines.push({
      type: "Feature",
      properties: {},
      geometry: {
        type: "LineString",
        coordinates: [
          [center.lng - step * 8, center.lat + i * step],
          [center.lng + step * 8, center.lat + i * step],
        ],
      },
    });
    lines.push({
      type: "Feature",
      properties: {},
      geometry: {
        type: "LineString",
        coordinates: [
          [center.lng + i * step, center.lat - step * 8],
          [center.lng + i * step, center.lat + step * 8],
        ],
      },
    });
  }
  return { type: "FeatureCollection" as const, features: lines };
}

function getConditionPalette(condition?: string) {
  if (condition === "Stress") {
    return { fill: "#d95340", stroke: "#ffaea3", labelBg: "bg-red-50 border-red-300 text-red-900" };
  }
  if (condition === "Watch") {
    return { fill: "#e0a12b", stroke: "#ffe19e", labelBg: "bg-amber-50 border-amber-300 text-amber-950" };
  }
  return { fill: "#38a169", stroke: "#bbf7d0", labelBg: "bg-forest-50 border-forest-300 text-forest-900" };
}

export function FarmBoundaryMap({
  farm,
  language = "en",
  heightClass = "h-[400px]",
  enableTilesDefault = true,
  editable = true,
  areaUnit = "acres",
  showOverlays = true,
  onSaveBoundary,
}: FarmBoundaryMapProps) {
  const copy = getCopy(language);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const [basemap, setBasemap] = useState<BasemapMode>(enableTilesDefault ? "satellite" : "grid");
  const [editMode, setEditMode] = useState(false);
  const [draftPoints, setDraftPoints] = useState<GeoPoint[]>(farm.boundary);
  const [saving, setSaving] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [selectedInfo, setSelectedInfo] = useState<"crop" | "water" | "health" | null>(null);

  useEffect(() => {
    setDraftPoints(farm.boundary);
    setEditMode(false);
    setSelectedInfo(null);
    setGpsStatus(null);
  }, [farm.id, farm.boundary]);

  const hasBoundary = farm.boundary.length >= 3;
  const draftArea = useMemo(() => calculatePolygonAreaAcres(draftPoints), [draftPoints]);
  const palette = getConditionPalette(farm.cropCondition);

  useEffect(() => {
    if (!containerRef.current) return;
    if (!hasBoundary && !editMode) return;

    let map: MapLibreMap | null = null;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: buildMapStyle(basemap),
        center: [farm.center.lng, farm.center.lat],
        zoom: 16,
        attributionControl: false,
      });

      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
      map.addControl(new maplibregl.ScaleControl({ maxWidth: 90, unit: "metric" }), "bottom-right");
      map.on("load", () => {
        setMapReady(true);
        setMapError(null);
      });
      map.on("error", () => {
        // Keep polygon layers rendered even when external tile server is blocked/offline
      });
      mapRef.current = map;
    } catch {
      setMapError("Interactive map could not load in this browser.");
    }

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map?.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basemap, hasBoundary, editMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.isStyleLoaded()) return;

    const upsertSource = (id: string, data: GeoJSON.FeatureCollection) => {
      const src = map.getSource(id) as maplibregl.GeoJSONSource | undefined;
      if (src) src.setData(data);
      else map.addSource(id, { type: "geojson", data });
    };

    if (basemap === "grid") {
      upsertSource("grid", buildSubtleGrid(farm.center));
      if (!map.getLayer("grid-line")) {
        map.addLayer({
          id: "grid-line",
          type: "line",
          source: "grid",
          paint: { "line-color": "#d4ddd0", "line-width": 1, "line-opacity": 0.7 },
        });
      }
    }

    const activePoints = editMode ? draftPoints : farm.boundary;
    const ring = toClosedGeoJsonRing(activePoints);

    upsertSource("farm-boundary", {
      type: "FeatureCollection",
      features:
        ring.length >= 4
          ? [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } }]
          : [],
    });

    if (!map.getLayer("farm-fill")) {
      try {
        map.addLayer({
          id: "farm-fill",
          type: "fill",
          source: "farm-boundary",
          paint: {
            "fill-color": palette.fill,
            "fill-opacity": basemap === "satellite" ? 0.2 : 0.28,
            "fill-opacity-transition": { duration: 600, delay: 0 },
          },
        });
      } catch {
        return;
      }
    } else {
      map.setPaintProperty("farm-fill", "fill-color", palette.fill);
      map.setPaintProperty("farm-fill", "fill-opacity", basemap === "satellite" ? 0.2 : 0.28);
    }

    if (!map.getLayer("farm-outline-glow")) {
      map.addLayer({
        id: "farm-outline-glow",
        type: "line",
        source: "farm-boundary",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": basemap === "satellite" ? palette.stroke : "#2f855a",
          "line-width": basemap === "satellite" ? 9 : 6,
          "line-opacity": basemap === "satellite" ? 0.28 : 0.16,
          "line-blur": 4,
          "line-opacity-transition": { duration: 600, delay: 0 },
        },
      });
    } else {
      map.setPaintProperty("farm-outline-glow", "line-color", basemap === "satellite" ? palette.stroke : "#2f855a");
      map.setPaintProperty("farm-outline-glow", "line-opacity", basemap === "satellite" ? 0.28 : 0.16);
    }

    if (!map.getLayer("farm-outline")) {
      map.addLayer({
        id: "farm-outline",
        type: "line",
        source: "farm-boundary",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": basemap === "satellite" ? palette.stroke : "#18472d",
          "line-width": 2.8,
          "line-opacity": 0.95,
          "line-opacity-transition": { duration: 500, delay: 0 },
        },
      });
    } else {
      map.setPaintProperty("farm-outline", "line-color", basemap === "satellite" ? palette.stroke : "#18472d");
    }

    // Optional farmer-defined sub-fields ONLY if explicitly created
    const fieldsGeo: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: farm.fields
        .filter((f) => f.boundary.length >= 3)
        .map((f) => ({
          type: "Feature",
          properties: { name: f.name },
          geometry: { type: "Polygon", coordinates: [toClosedGeoJsonRing(f.boundary)] },
        })),
    };
    upsertSource("farmer-fields", fieldsGeo);
    if (!map.getLayer("farmer-fields-line")) {
      map.addLayer({
        id: "farmer-fields-line",
        type: "line",
        source: "farmer-fields",
        paint: { "line-color": "#ffffff", "line-width": 2, "line-dasharray": [3, 2] },
      });
    }

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (editMode) {
      draftPoints.forEach((pt, idx) => {
        const el = document.createElement("div");
        el.className =
          "flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-forest-800 text-[11px] font-bold text-white shadow-md";
        el.textContent = String(idx + 1);
        markersRef.current.push(
          new maplibregl.Marker({ element: el }).setLngLat([pt.lng, pt.lat]).addTo(map)
        );
      });
    } else if (hasBoundary) {
      const c = getPolygonCentroid(farm.boundary);
      const pill = document.createElement("div");
      pill.className =
        "rounded-full border-2 border-white bg-forest-950/90 px-3 py-1 text-xs font-bold text-white shadow-lg whitespace-nowrap backdrop-blur-sm";
      const cropLabel = localizeCropName(farm.primaryCrop, language);
      pill.textContent = `${cropLabel} · ${formatArea(farm.totalAreaAcres, areaUnit)}`;
      markersRef.current.push(
        new maplibregl.Marker({ element: pill }).setLngLat([c.lng, c.lat]).addTo(map)
      );
    }

    // Frame the selected farm generously so surrounding agricultural fields & canals remain visible
    if (!editMode && hasBoundary) {
      const bounds = new maplibregl.LngLatBounds();
      farm.boundary.forEach((p) => bounds.extend([p.lng, p.lat]));
      map.fitBounds(bounds as LngLatBoundsLike, {
        padding: 76,
        maxZoom: 16.2,
        duration: 900,
        essential: true,
      });
    } else if (!editMode) {
      map.flyTo({
        center: [farm.center.lng, farm.center.lat],
        zoom: 15.5,
        duration: 900,
        essential: true,
      });
    }
  }, [farm, mapReady, editMode, draftPoints, basemap, areaUnit, hasBoundary, palette, language]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const onClick = (e: maplibregl.MapMouseEvent) => {
      if (!editMode) return;
      setDraftPoints((prev) => [
        ...prev,
        { lng: Number(e.lngLat.lng.toFixed(6)), lat: Number(e.lngLat.lat.toFixed(6)) },
      ]);
    };
    map.getCanvas().style.cursor = editMode ? "crosshair" : "grab";
    map.on("click", onClick);
    return () => {
      map.off("click", onClick);
    };
  }, [editMode, mapReady]);

  function handleLocateMe() {
    if (!("geolocation" in navigator)) {
      setGpsStatus("Device GPS is not supported in this browser.");
      return;
    }
    setGpsStatus(language === "te" ? "GPS స్థానం పొందుతున్నాము..." : "Finding your GPS location...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsStatus(null);
        mapRef.current?.flyTo({
          center: [pos.coords.longitude, pos.coords.latitude],
          zoom: 17,
          duration: 600,
        });
      },
      () => {
        setGpsStatus(
          language === "te"
            ? "GPS అనుమతి నిరాకరించబడింది. మ్యాప్‌ను చేతితో కదిపి మీ పొలాన్ని చూడండి."
            : "Location permission denied. Pan/zoom the map manually to find your land."
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  async function handleSave() {
    if (!onSaveBoundary || draftPoints.length < 3) return;
    setSaving(true);
    try {
      const area = calculatePolygonAreaAcres(draftPoints);
      const center = getPolygonCentroid(draftPoints);
      await onSaveBoundary(draftPoints, area, center);
      setEditMode(false);
    } finally {
      setSaving(false);
    }
  }

  if (!hasBoundary && !editMode) {
    return (
      <div className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-earth-300 bg-sage-50/80 p-8 text-center ${heightClass}`}>
        <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-card border border-sage-200 text-forest-700 shadow-sm">
          <MapPin className="h-8 w-8" />
        </div>
        <h3 className="text-lg font-bold text-foreground">{copy.home.noBoundaryTitle}</h3>
        <p className="mt-1.5 max-w-md text-sm text-muted-foreground leading-relaxed">
          {farm.totalAreaAcres > 0
            ? language === "te"
              ? `నమోదు చేసిన విస్తీర్ణం: ${formatArea(farm.totalAreaAcres, areaUnit)}. మ్యాప్‌లో చూపించడానికి అసలు సరిహద్దు గీయండి.`
              : `Recorded area: ${formatArea(farm.totalAreaAcres, areaUnit)} (manual entry). Draw the actual polygon on satellite view anytime.`
            : copy.home.noBoundaryBody}
        </p>
        {editable && onSaveBoundary && (
          <Button
            size="lg"
            className="mt-5 rounded-full px-6 font-bold"
            onClick={() => {
              setDraftPoints([]);
              setEditMode(true);
            }}
          >
            <PencilLine className="h-5 w-5" />
            {copy.home.drawBoundaryBtn}
          </Button>
        )}
      </div>
    );
  }

  const waterLow = (farm.waterStatusPct ?? 60) < 50;
  const HealthIcon = farm.cropCondition === "Healthy" ? ShieldCheck : AlertTriangle;

  return (
    <div className="space-y-3">
      {/* Clean layer & edit controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-full border border-border bg-muted p-0.5 text-xs">
          {(["satellite", "roads", "grid"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMapReady(false);
                setBasemap(m);
              }}
              className={`rounded-full px-3 py-1 font-semibold capitalize transition ${
                basemap === m
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {m === "satellite"
                ? language === "te" ? "శాటిలైట్" : "Satellite"
                : m === "roads"
                ? language === "te" ? "రోడ్లు" : "Roads"
                : language === "te" ? "గ్రిడ్" : "Grid"}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {editMode && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 rounded-full px-3 text-xs font-semibold"
              onClick={handleLocateMe}
            >
              <Crosshair className="h-3.5 w-3.5" />
              GPS
            </Button>
          )}
          {editable && onSaveBoundary && !editMode && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setDraftPoints(farm.boundary);
                setEditMode(true);
              }}
              className="h-8 rounded-full px-3.5 text-xs font-semibold"
            >
              <PencilLine className="h-3.5 w-3.5" />
              {language === "te" ? "సరిహద్దు మార్చండి" : "Edit Boundary"}
            </Button>
          )}
        </div>
      </div>

      {gpsStatus && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          {gpsStatus}
        </div>
      )}

      {editMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-forest-300 bg-forest-50 p-3 text-xs sm:text-sm text-forest-950">
          <div className="font-semibold">
            {language === "te"
              ? `పొలం మూలలను నొక్కండి (${draftPoints.length} గుర్తులు · ~${formatArea(draftArea, areaUnit)})`
              : `Tap your farm's real corners (${draftPoints.length} pts · ~${formatArea(draftArea, areaUnit)})`}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button type="button" variant="outline" size="sm" onClick={() => setDraftPoints((p) => p.slice(0, -1))} disabled={draftPoints.length === 0}>
              <Undo2 className="h-4 w-4" />
              {language === "te" ? "వెనక్కి" : "Undo"}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setDraftPoints([])}>
              <Trash2 className="h-4 w-4" />
              {language === "te" ? "చెరిపేయి" : "Clear"}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => { setDraftPoints(farm.boundary); setEditMode(false); }}>
              <RotateCcw className="h-4 w-4" />
              {copy.common.cancel}
            </Button>
            <Button type="button" size="sm" onClick={handleSave} disabled={draftPoints.length < 3 || saving}>
              <Check className="h-4 w-4" />
              {saving ? "..." : copy.common.save}
            </Button>
          </div>
        </div>
      )}

      {/* Map canvas */}
      <div className={`relative w-full overflow-hidden rounded-2xl border border-border bg-sage-100 shadow-sm ${heightClass}`}>
        {mapError ? (
          <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
            {mapError}
          </div>
        ) : (
          <div ref={containerRef} className="h-full w-full" aria-label="Interactive satellite farm map" />
        )}

        {/* Provenance pill top-left */}
        {!editMode && (
          <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-forest-950/80 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
              <Globe2 className="h-3 w-3" />
              {farm.center.lat.toFixed(4)}°N, {farm.center.lng.toFixed(4)}°E
            </span>
            {farm.isSample && (
              <span className="rounded-full bg-amber-600/95 px-2.5 py-1 text-[10px] font-bold text-white shadow">
                {language === "te" ? "నమూనా డేటా (Demo)" : "Demo Data · Sample Farm"}
              </span>
            )}
          </div>
        )}

        {/* Tappable overlays */}
        {showOverlays && !editMode && hasBoundary && (
          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-2 pointer-events-none">
            <button
              type="button"
              onClick={() => setSelectedInfo(selectedInfo === "crop" ? null : "crop")}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-card/95 border border-border px-3.5 py-1.5 text-xs font-bold text-foreground shadow-md hover:bg-forest-50 transition"
            >
              <Sprout className="h-3.5 w-3.5 text-forest-700" />
              {localizeCropName(farm.primaryCrop, language)}
            </button>
            <button
              type="button"
              onClick={() => setSelectedInfo(selectedInfo === "water" ? null : "water")}
              className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold shadow-md transition ${
                waterLow ? "bg-amber-50 border-amber-300 text-amber-950" : "bg-card/95 border-border text-foreground"
              }`}
            >
              <Droplets className={`h-3.5 w-3.5 ${waterLow ? "text-amber-700" : "text-sky-700"}`} />
              {waterLow ? (language === "te" ? "నీరు తక్కువ" : "Low water") : (language === "te" ? "నీరు బాగుంది" : "Water good")}
            </button>
            <button
              type="button"
              onClick={() => setSelectedInfo(selectedInfo === "health" ? null : "health")}
              className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold shadow-md transition ${palette.labelBg}`}
            >
              <HealthIcon className="h-3.5 w-3.5" />
              {farm.cropCondition ? copy.status[farm.cropCondition] : copy.common.good}
            </button>
          </div>
        )}

        {selectedInfo && !editMode && (
          <div className="absolute top-12 left-3 max-w-xs rounded-2xl border border-border bg-card/95 backdrop-blur-sm p-3.5 shadow-lg text-xs space-y-1">
            {selectedInfo === "crop" && (
              <>
                <div className="font-bold text-sm text-foreground">{localizeCropName(farm.primaryCrop, language)}</div>
                <p className="text-muted-foreground">
                  {formatArea(farm.totalAreaAcres, areaUnit)} · {farm.growthStage ? copy.stages[farm.growthStage] : "Stage not set"}
                </p>
              </>
            )}
            {selectedInfo === "water" && (
              <>
                <div className="font-bold text-sm text-foreground">{language === "te" ? "నీటి పరిస్థితి" : "Water Status"}</div>
                <p className="text-muted-foreground">
                  {farm.waterStatusPct !== undefined
                    ? `Sample moisture ~${farm.waterStatusPct}%. Always check soil by hand.`
                    : "No moisture sensor linked yet."}
                </p>
              </>
            )}
            {selectedInfo === "health" && (
              <>
                <div className="font-bold text-sm text-foreground">{language === "te" ? "పంట ఆరోగ్యం" : "Crop Health"}</div>
                <p className="text-muted-foreground">
                  {farm.cropCondition === "Watch"
                    ? "Check leaves closely today and save photos in Crop Health."
                    : "Routine scouting recommended."}
                </p>
              </>
            )}
            <button type="button" onClick={() => setSelectedInfo(null)} className="text-[11px] font-bold text-forest-700 underline">
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
