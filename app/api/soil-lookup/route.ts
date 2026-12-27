import { NextRequest, NextResponse } from "next/server";
import { SoilGridsSnapshot } from "@/types";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "Valid lat and lng are required." }, { status: 400 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

  try {
    const url =
      `https://rest.isric.org/soilgrids/v2.0/properties/query` +
      `?lon=${lng.toFixed(4)}&lat=${lat.toFixed(4)}` +
      `&property=phh2o&property=clay&property=sand&property=silt&property=soc&property=nitrogen` +
      `&depth=0-5cm&value=mean`;

    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`SoilGrids HTTP ${res.status}`);
    const data = await res.json();

    const extractMean = (name: string): number | null => {
      const layer = (data.properties?.layers ?? []).find(
        (l: { name: string }) => l.name === name
      );
      const val = layer?.depths?.[0]?.values?.mean;
      return typeof val === "number" ? val : null;
    };

    const phRaw = extractMean("phh2o");
    const clayRaw = extractMean("clay");
    const sandRaw = extractMean("sand");
    const siltRaw = extractMean("silt");
    const socRaw = extractMean("soc");
    const nRaw = extractMean("nitrogen");

    const snapshot: SoilGridsSnapshot = {
      lat,
      lng,
      ph: phRaw !== null ? Number((phRaw / 10).toFixed(1)) : null,
      clayPct: clayRaw !== null ? Number((clayRaw / 10).toFixed(1)) : null,
      sandPct: sandRaw !== null ? Number((sandRaw / 10).toFixed(1)) : null,
      siltPct: siltRaw !== null ? Number((siltRaw / 10).toFixed(1)) : null,
      socGKg: socRaw !== null ? Number((socRaw / 10).toFixed(1)) : null,
      nitrogenGKg: nRaw !== null ? Number((nRaw / 100).toFixed(2)) : null,
      provenance: {
        origin: "verified_external",
        source: "ISRIC SoilGrids v2.0 (250m global topsoil 0–5cm)",
        timestamp: new Date().toISOString(),
        note: "Satellite-modeled regional baseline — always confirm with a local physical lab test before applying fertilizers.",
      },
    };

    return NextResponse.json(snapshot);
  } catch {
    return NextResponse.json(
      {
        error: "ISRIC SoilGrids could not be reached right now.",
        provenance: {
          origin: "sample",
          source: "Service temporarily unreachable",
          timestamp: new Date().toISOString(),
          note: "Enter your physical Soil Health Card / lab test values directly below.",
        },
      },
      { status: 503 }
    );
  } finally {
    clearTimeout(timer);
  }
}
