import { ProvenanceMeta } from "./common";

export interface DailyForecast {
  date: string;
  dayLabel: string;
  condition: "Clear" | "Partly Cloudy" | "Overcast" | "Light Rain" | "Heavy Rain" | "Humid";
  tempMinC: number;
  tempMaxC: number;
  rainProbPct: number;
  rainMm: number;
  humidityPct: number;
  windKmh: number;
}

export interface MonthlyRainfall {
  month: string;
  currentMm: number;
  historicalAvgMm: number;
}

export interface WeatherAlert {
  id: string;
  severity: "Advisory" | "Watch" | "Warning";
  title: string;
  summary: string;
  recommendedAction: string;
  validUntil: string;
}

export interface WeatherSnapshot {
  locationLabel: string;
  currentTempC: number;
  feelsLikeC: number;
  humidityPct: number;
  rainfallLast24hMm: number;
  windSpeedKmh: number;
  evapotranspirationMm: number;
  condition: string;
  forecast7Day: DailyForecast[];
  rainfallHistory: MonthlyRainfall[];
  alerts: WeatherAlert[];
  isIllustrative: boolean;
  provenance?: ProvenanceMeta;
}

export interface SoilMoisturePoint {
  date: string;
  northPlotPct: number;
  southPlotPct: number;
  eastPlotPct: number;
  thresholdPct: number;
}

export interface IrrigationScheduleItem {
  id: string;
  farmId: string;
  fieldName: string;
  cropName: string;
  method: string;
  scheduledDate: string;
  durationMinutes: number;
  estimatedLiters: number;
  status: "Planned" | "Completed" | "Skipped";
  reason: string;
}

export interface YieldSeriesPoint {
  season: string;
  wheat: number;
  rice: number;
  soybean: number;
  cotton: number;
  benchmark: number;
}

export interface HarvestRecord {
  id: string;
  farmId: string;
  year: number;
  season: string;
  crop: string;
  areaAcres: number;
  totalQuintals: number;
  yieldQPerAcre: number;
  moisturePct: number;
  revenueInr: number;
}
