import { NextRequest, NextResponse } from "next/server";

/**
 * Integrates NASA POWER daily global agroclimatology API (free, keyless).
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "Valid lat/lng required." }, { status: 400 });
  }

  const end = new Date();
  end.setDate(end.getDate() - 3); // NASA POWER latency buffer
  const start = new Date(end);
  start.setDate(start.getDate() - 14);
  const fmt = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

  try {
    const url =
      `https://power.larc.nasa.gov/api/temporal/daily/point` +
      `?parameters=T2M_MAX,T2M_MIN,PRECTOTCORR,ALLSKY_SFC_SW_DWN` +
      `&community=AG&longitude=${lng.toFixed(4)}&latitude=${lat.toFixed(4)}` +
      `&start=${fmt(start)}&end=${fmt(end)}&format=JSON`;

    const res = await fetch(url, { signal: controller.signal, next: { revalidate: 86400 } });
    if (!res.ok) throw new Error(`NASA POWER HTTP ${res.status}`);
    const data = await res.json();
    const params = data.properties?.parameter ?? {};
    const dates = Object.keys(params.T2M_MAX ?? {}).filter((k) => params.T2M_MAX[k] > -900);

    const totalRainMm = dates.reduce((s, d) => s + Math.max(0, Number(params.PRECTOTCORR?.[d] ?? 0)), 0);
    const avgSolar =
      dates.length > 0
        ? dates.reduce((s, d) => s + Math.max(0, Number(params.ALLSKY_SFC_SW_DWN?.[d] ?? 0)), 0) /
          dates.length
        : null;

    return NextResponse.json({
      daysAnalyzed: dates.length,
      recentRainMm: Number(totalRainMm.toFixed(1)),
      avgSolarMjM2: avgSolar !== null ? Number(avgSolar.toFixed(2)) : null,
      provenance: {
        origin: "verified_external",
        source: "NASA POWER Agroclimatology API (keyless)",
        timestamp: new Date().toISOString(),
        note: `Recent ${dates.length}-day satellite/reanalysis window ending ${fmt(end)}.`,
      },
    });
  } catch {
    return NextResponse.json(
      {
        error: "NASA POWER is temporarily unreachable.",
        provenance: {
          origin: "sample",
          source: "NASA POWER unreachable",
          timestamp: new Date().toISOString(),
        },
      },
      { status: 503 }
    );
  } finally {
    clearTimeout(timer);
  }
}
