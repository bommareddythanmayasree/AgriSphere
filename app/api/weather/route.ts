import { NextRequest, NextResponse } from "next/server";
import fallbackWeather from "@/data/weather.json";
import { DailyForecast, WeatherAlert, WeatherSnapshot } from "@/types";

function mapWmoCode(code: number): DailyForecast["condition"] {
  if (code === 0) return "Clear";
  if (code <= 2) return "Partly Cloudy";
  if (code === 3 || code === 45 || code === 48) return "Overcast";
  if (code >= 63 || code >= 81 || code >= 95) return "Heavy Rain";
  if (code >= 51) return "Light Rain";
  return "Partly Cloudy";
}

function buildFallback(label: string): WeatherSnapshot {
  return {
    ...(fallbackWeather as WeatherSnapshot),
    locationLabel: label,
    isIllustrative: true,
    provenance: {
      origin: "sample",
      source: "Local sample fallback (Open-Meteo unreachable)",
      timestamp: new Date().toISOString(),
      note: "Offline fallback profile — NOT live weather data.",
    },
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const label = searchParams.get("label") ?? "Farm Location";

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return NextResponse.json(buildFallback(label));
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,relative_humidity_2m_mean,wind_speed_10m_max,et0_fao_evapotranspiration` +
      `&timezone=auto&forecast_days=7`;

    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 1800 },
    });

    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const data = await res.json();

    const times: string[] = data.daily?.time ?? [];
    if (times.length === 0) throw new Error("Empty Open-Meteo daily payload");

    const forecast7Day: DailyForecast[] = times.map((dateStr, i) => {
      const d = new Date(`${dateStr}T12:00:00`);
      const dayLabel =
        i === 0 ? "Today" : d.toLocaleDateString("en-US", { weekday: "short" });
      return {
        date: dateStr,
        dayLabel,
        condition: mapWmoCode(Number(data.daily.weather_code?.[i] ?? 0)),
        tempMinC: Math.round(Number(data.daily.temperature_2m_min?.[i] ?? 18)),
        tempMaxC: Math.round(Number(data.daily.temperature_2m_max?.[i] ?? 28)),
        rainProbPct: Math.round(Number(data.daily.precipitation_probability_max?.[i] ?? 0)),
        rainMm: Number(Number(data.daily.precipitation_sum?.[i] ?? 0).toFixed(1)),
        humidityPct: Math.round(
          Number(
            data.daily.relative_humidity_2m_mean?.[i] ??
              data.current?.relative_humidity_2m ??
              0
          )
        ),
        windKmh: Math.round(Number(data.daily.wind_speed_10m_max?.[i] ?? 0)),
      };
    });

    const alerts: WeatherAlert[] = [];
    const rainNext48 = (forecast7Day[0]?.rainMm ?? 0) + (forecast7Day[1]?.rainMm ?? 0);
    if (rainNext48 >= 10) {
      alerts.push({
        id: "om_rain",
        severity: rainNext48 >= 30 ? "Warning" : "Watch",
        title: `Rain expected (${rainNext48.toFixed(1)} mm in next 48 hours)`,
        summary: "Derived from live Open-Meteo precipitation sum forecast.",
        recommendedAction: "Pause scheduled irrigation, delay foliar sprays, and keep drainage channels clear.",
        validUntil: forecast7Day[1]?.date ?? times[0],
      });
    }
    const maxTemp = Math.max(...forecast7Day.map((d) => d.tempMaxC));
    if (maxTemp >= 38) {
      alerts.push({
        id: "om_heat",
        severity: "Watch",
        title: `High daytime heat forecast (${maxTemp}°C)`,
        summary: "Sustained high temperatures raise crop water loss (ET₀).",
        recommendedAction: "Prefer early morning watering and check young leaves for heat wilting.",
        validUntil: forecast7Day[2]?.date ?? times[0],
      });
    }
    if (alerts.length === 0) {
      alerts.push({
        id: "om_calm",
        severity: "Advisory",
        title: "No major rain or heat alerts in next 7 days",
        summary: "Based on current Open-Meteo 7-day forecast.",
        recommendedAction: "Continue routine field checks and morning irrigation planning.",
        validUntil: forecast7Day[forecast7Day.length - 1]?.date ?? times[0],
      });
    }

    const et0Val = data.daily?.et0_fao_evapotranspiration?.[0];
    const snapshot: WeatherSnapshot = {
      locationLabel: label,
      currentTempC: Math.round(Number(data.current?.temperature_2m ?? forecast7Day[0].tempMaxC)),
      feelsLikeC: Math.round(
        Number(data.current?.apparent_temperature ?? data.current?.temperature_2m ?? forecast7Day[0].tempMaxC)
      ),
      humidityPct: Math.round(Number(data.current?.relative_humidity_2m ?? forecast7Day[0].humidityPct)),
      // Accurate daily precipitation sum rather than mislabelling instantaneous precipitation
      rainfallLast24hMm: Number(Number(data.daily?.precipitation_sum?.[0] ?? 0).toFixed(1)),
      windSpeedKmh: Math.round(Number(data.current?.wind_speed_10m ?? forecast7Day[0].windKmh)),
      evapotranspirationMm: typeof et0Val === "number" ? Number(et0Val.toFixed(2)) : 0,
      condition: mapWmoCode(Number(data.current?.weather_code ?? data.daily?.weather_code?.[0] ?? 0)),
      forecast7Day,
      // Explicitly omit fabricated regional monthly normals for arbitrary coordinates
      rainfallHistory: [],
      alerts,
      isIllustrative: false,
      provenance: {
        origin: "verified_external",
        source: "Open-Meteo Global Weather API (keyless)",
        timestamp: new Date().toISOString(),
        note: `Coordinates: ${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E · Precipitation shows today's expected daily sum.`,
      },
    };

    return NextResponse.json(snapshot);
  } catch {
    return NextResponse.json(buildFallback(label));
  } finally {
    clearTimeout(timer);
  }
}
