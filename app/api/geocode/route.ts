import { NextRequest, NextResponse } from "next/server";

export interface GeocodeResult {
  displayName: string;
  lat: number;
  lng: number;
  country?: string;
  state?: string;
}

/**
 * Keyless global geocoding via OpenStreetMap Nominatim.
 * Requires a descriptive User-Agent per Nominatim usage policy.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim();

  if (!q || q.length < 2) {
    return NextResponse.json({ results: [], error: "Enter at least 2 characters to search." }, { status: 400 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "AgriSphere-FarmerPlatform/1.0 (https://agrisphere.local)",
        Accept: "application/json",
      },
      signal: controller.signal,
      next: { revalidate: 3600 },
    });

    if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
    const data = await res.json();

    const results: GeocodeResult[] = (Array.isArray(data) ? data : []).map(
      (item: {
        display_name: string;
        lat: string;
        lon: string;
        address?: { country?: string; state?: string };
      }) => ({
        displayName: item.display_name,
        lat: Number(item.lat),
        lng: Number(item.lon),
        country: item.address?.country,
        state: item.address?.state,
      })
    );

    return NextResponse.json({
      results,
      source: "OpenStreetMap Nominatim (keyless global geocoder)",
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      {
        results: [],
        error: "Place search could not be reached. Please use GPS or tap the map manually.",
      },
      { status: 503 }
    );
  } finally {
    clearTimeout(timer);
  }
}
