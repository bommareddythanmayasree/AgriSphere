"use client";

import React from "react";
import { CloudRain, Droplets, Volume2, VolumeX, Wind } from "lucide-react";
import { WeatherIllustration } from "@/components/visual/CropVisuals";
import { DataNotice } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAsyncData, useFarmContext, useVoice } from "@/hooks";
import { getCopy } from "@/lib/i18n";
import { referenceDataService } from "@/services";

export function WeatherModule() {
  const { selectedFarm, language } = useFarmContext();
  const copy = getCopy(language);
  const voice = useVoice(language);
  const weatherState = useAsyncData(
    () =>
      referenceDataService.getWeatherSnapshot(
        selectedFarm ? `${selectedFarm.district}, ${selectedFarm.state}` : undefined,
        selectedFarm?.center
      ),
    [selectedFarm?.id, selectedFarm?.center.lat, selectedFarm?.center.lng]
  );

  const climateState = useAsyncData(
    () =>
      selectedFarm
        ? referenceDataService.getClimateContext(selectedFarm.center)
        : Promise.resolve(null),
    [selectedFarm?.id, selectedFarm?.center.lat, selectedFarm?.center.lng]
  );

  const weather = weatherState.data;
  const maxRain = Math.max(...(weather?.rainfallHistory.map((m) => m.currentMm) ?? [100]), 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{copy.nav.weather}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {language === "te"
              ? "ఈరోజు మరియు రాబోయే రోజుల సులభ వాతావరణ చిత్రం."
              : "Simple visual weather guide for your farm decisions."}
          </p>
        </div>
        <Badge variant={weather && !weather.isIllustrative ? "success" : "warning"}>
          {weather && !weather.isIllustrative ? "Live · Open-Meteo" : copy.common.sampleData}
        </Badge>
      </div>

      <DataNotice tone={weather && !weather.isIllustrative ? "info" : "warning"}>
        {weather?.provenance?.source
          ? `${weather.provenance.source} · ${weather.provenance.note ?? ""}`
          : language === "te"
          ? "ఇది నమూనా వాతావరణం మాత్రమే — లైవ్ IMD సమాచారం కాదు."
          : "Sample weather profile only — not a live IMD forecast."}
      </DataNotice>

      {climateState.data && (
        <div className="rounded-2xl border border-sage-200 bg-sage-50/75 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <span className="font-bold text-foreground">NASA POWER Recent Agro-Climate ({climateState.data.daysAnalyzed} days): </span>
            <span className="text-muted-foreground">
              Rain: <strong>{climateState.data.recentRainMm} mm</strong>
              {climateState.data.avgSolarMjM2 !== null ? ` · Solar avg: ${climateState.data.avgSolarMjM2} MJ/m²/day` : ""}
            </span>
          </div>
          <Badge variant="info">Verified External</Badge>
        </div>
      )}

      {weather && (
        <>
          {/* Hero today card */}
          <div className="rounded-3xl border border-sage-200 bg-gradient-to-br from-sage-50 via-card to-earth-50 p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <WeatherIllustration condition={weather.condition} className="h-24 w-28" />
              <div>
                <div className="text-5xl font-bold tabular-nums text-foreground">
                  {weather.currentTempC}°C
                </div>
                <div className="text-base font-semibold text-muted-foreground mt-1">
                  {weather.condition}
                </div>
                <div className="flex flex-wrap gap-3 mt-2 text-xs font-medium text-muted-foreground">
                  <span className="flex items-center gap-1"><Droplets className="h-4 w-4 text-sky-700" /> {weather.humidityPct}%</span>
                  <span className="flex items-center gap-1"><Wind className="h-4 w-4 text-sage-700" /> {weather.windSpeedKmh} km/h</span>
                </div>
              </div>
            </div>

            <Button
              size="lg"
              variant="outline"
              className="rounded-full font-bold bg-card"
              onClick={() =>
                voice.speak(
                  language === "te"
                    ? `ఈరోజు ఉష్ణోగ్రత ${weather.currentTempC} డిగ్రీలు. ${weather.alerts[0]?.recommendedAction ?? ""}`
                    : `Today sample temperature is ${weather.currentTempC} degrees. ${weather.alerts[0]?.recommendedAction ?? ""}`,
                  "wx_today"
                )
              }
            >
              {voice.speakingId === "wx_today" && voice.isSpeaking ? (
                <VolumeX className="h-5 w-5" />
              ) : (
                <Volume2 className="h-5 w-5" />
              )}
              {copy.common.listen}
            </Button>
          </div>

          {/* 7-day visual cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {weather.forecast7Day.map((day) => (
              <div
                key={day.date}
                className={`rounded-2xl border p-3.5 text-center space-y-2 ${
                  day.rainProbPct >= 45
                    ? "border-sky-300 bg-sky-50/70"
                    : "border-border bg-card"
                }`}
              >
                <div className="text-xs font-bold text-foreground">{day.dayLabel}</div>
                <div className="flex justify-center">
                  <WeatherIllustration condition={day.condition} className="h-12 w-14" />
                </div>
                <div className="text-base font-bold tabular-nums">
                  {day.tempMaxC}° <span className="text-xs font-normal text-muted-foreground">/ {day.tempMinC}°</span>
                </div>
                <div className="space-y-1">
                  <div className="h-2 rounded-full bg-earth-200 overflow-hidden">
                    <div
                      className="h-full bg-sky-600 rounded-full"
                      style={{ width: `${day.rainProbPct}%` }}
                    />
                  </div>
                  <div className="text-[11px] font-semibold text-sky-800 flex items-center justify-center gap-1">
                    <CloudRain className="h-3 w-3" />
                    {day.rainProbPct}%
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Simple advice cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {weather.alerts.map((alert) => (
              <div key={alert.id} className="rounded-3xl border-2 border-amber-200 bg-amber-50/80 p-5 space-y-2 text-amber-950">
                <Badge variant="warning">{alert.severity}</Badge>
                <h2 className="text-base font-bold">{alert.title}</h2>
                <p className="text-sm leading-relaxed">{alert.recommendedAction}</p>
              </div>
            ))}
          </div>

          {/* Simple visual monthly rainfall bars (shown only when real/fallback series present) */}
          {weather.rainfallHistory.length > 0 && (
            <div className="rounded-3xl border border-border bg-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-foreground">
                  {language === "te" ? "నెలవారీ వర్షపాతం (నమూనా)" : "Rainfall Through the Year (Sample Fallback)"}
                </h2>
                <Badge variant="muted">{copy.common.sampleData}</Badge>
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 items-end h-36 pt-2">
                {weather.rainfallHistory.map((m) => (
                  <div key={m.month} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <div
                      className="w-full max-w-[28px] rounded-t-lg bg-sky-600/80 transition-all"
                      style={{ height: `${Math.max(4, Math.round((m.currentMm / maxRain) * 100))}%` }}
                      title={`${m.currentMm} mm`}
                    />
                    <span className="text-[10px] font-semibold text-muted-foreground">{m.month}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
