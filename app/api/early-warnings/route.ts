import { NextRequest, NextResponse } from "next/server";
import { generateEarlyWarnings } from "@/lib/agronomy/earlyWarning";
import { GrowthStage, IrrigationType, WeatherSnapshot } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const weather = body?.weather as WeatherSnapshot | undefined;
    if (!weather || !Array.isArray(weather.forecast7Day)) {
      return NextResponse.json(
        { error: "Valid weather snapshot with forecast7Day is required." },
        { status: 400 }
      );
    }

    const warnings = generateEarlyWarnings({
      weather,
      cropName: typeof body.cropName === "string" ? body.cropName : undefined,
      growthStage: body.growthStage as GrowthStage | undefined,
      areaAcres: typeof body.areaAcres === "number" ? body.areaAcres : 1,
      irrigationMethod: body.irrigationMethod as IrrigationType | undefined,
    });

    return NextResponse.json({
      warnings,
      count: warnings.length,
      provenance: {
        origin: weather.isIllustrative ? "sample" : "verified_external",
        source: weather.isIllustrative
          ? "AgriSphere Early Warnings (sample fallback weather)"
          : "AgriSphere Early Warnings (live Open-Meteo + FAO-56 + crop stage rules)",
        timestamp: new Date().toISOString(),
      },
    });
  } catch {
    return NextResponse.json({ error: "Invalid early-warning request." }, { status: 400 });
  }
}
