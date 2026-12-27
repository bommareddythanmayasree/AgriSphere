import cropsData from "@/data/crops.json";
import weatherData from "@/data/weather.json";
import irrigationData from "@/data/irrigation.json";
import yieldData from "@/data/yield.json";
import marketplaceData from "@/data/marketplace.json";
import mandiData from "@/data/mandi.json";
import schemesData from "@/data/schemes.json";
import { STORAGE_KEYS } from "@/lib/constants";
import { generateId } from "@/lib/utils";
import {
  CommodityPriceTrend,
  CropProfile,
  GovernmentScheme,
  HarvestRecord,
  HealthObservationRecord,
  IrrigationScheduleItem,
  MandiPriceRow,
  MarketplaceListing,
  SoilMoisturePoint,
  WeatherSnapshot,
  YieldSeriesPoint,
} from "@/types";
import { readStorage, resolveAsync, writeStorage } from "./storage";

export const referenceDataService = {
  async listCrops(): Promise<CropProfile[]> {
    return resolveAsync(cropsData as CropProfile[]);
  },

  async getWeatherSnapshot(
    farmLocationLabel?: string,
    coords?: { lat: number; lng: number }
  ): Promise<WeatherSnapshot> {
    if (typeof window !== "undefined" && coords) {
      try {
        const params = new URLSearchParams({
          lat: String(coords.lat),
          lng: String(coords.lng),
          label: farmLocationLabel ?? "Farm Location",
        });
        const res = await fetch(`/api/weather?${params.toString()}`);
        if (res.ok) {
          return (await res.json()) as WeatherSnapshot;
        }
      } catch {
        // Fallback to illustrative JSON below when offline
      }
    }
    const base = weatherData as WeatherSnapshot;
    return resolveAsync({
      ...base,
      locationLabel: farmLocationLabel
        ? `Sample Profile · ${farmLocationLabel}`
        : base.locationLabel,
      isIllustrative: true,
      provenance: {
        origin: "sample",
        source: "Local sample fallback",
        timestamp: new Date().toISOString(),
        note: "Offline or weather API unavailable.",
      },
    });
  },

  async getClimateContext(coords: { lat: number; lng: number }): Promise<{
    daysAnalyzed: number;
    recentRainMm: number;
    avgSolarMjM2: number | null;
    provenance: { origin: string; source: string; timestamp: string; note?: string };
  } | null> {
    try {
      const res = await fetch(`/api/climate?lat=${coords.lat}&lng=${coords.lng}`);
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  async getSoilMoistureSeries(): Promise<SoilMoisturePoint[]> {
    return resolveAsync(irrigationData.soilMoistureSeries as SoilMoisturePoint[]);
  },

  async listIrrigationPlans(farmId?: string): Promise<IrrigationScheduleItem[]> {
    const stored = readStorage<IrrigationScheduleItem[] | null>(
      STORAGE_KEYS.IRRIGATION_PLANS,
      null
    );
    const items = stored ?? (irrigationData.schedulesSeed as IrrigationScheduleItem[]);
    return resolveAsync(farmId ? items.filter((i) => i.farmId === farmId) : items);
  },

  async createIrrigationPlan(
    item: Omit<IrrigationScheduleItem, "id">
  ): Promise<IrrigationScheduleItem[]> {
    const existing = await this.listIrrigationPlans();
    const created: IrrigationScheduleItem = { ...item, id: generateId("irr") };
    const next = [created, ...existing];
    writeStorage(STORAGE_KEYS.IRRIGATION_PLANS, next);
    return resolveAsync(next);
  },

  async updateIrrigationStatus(
    id: string,
    status: IrrigationScheduleItem["status"]
  ): Promise<IrrigationScheduleItem[]> {
    const existing = await this.listIrrigationPlans();
    const next = existing.map((i) => (i.id === id ? { ...i, status } : i));
    writeStorage(STORAGE_KEYS.IRRIGATION_PLANS, next);
    return resolveAsync(next);
  },

  async getYieldTrends(): Promise<YieldSeriesPoint[]> {
    return resolveAsync(yieldData.yieldTrends as YieldSeriesPoint[]);
  },

  async listHarvestHistory(farmId?: string): Promise<HarvestRecord[]> {
    const all = yieldData.harvestHistory as HarvestRecord[];
    return resolveAsync(farmId ? all.filter((h) => h.farmId === farmId) : all);
  },

  async listMarketplaceListings(): Promise<MarketplaceListing[]> {
    const userListings = readStorage<MarketplaceListing[]>(
      STORAGE_KEYS.MARKETPLACE_USER_LISTINGS,
      []
    );
    return resolveAsync([...userListings, ...(marketplaceData as MarketplaceListing[])]);
  },

  async createUserListing(
    input: Omit<MarketplaceListing, "id" | "verifiedBadgeNote">
  ): Promise<MarketplaceListing> {
    const existing = readStorage<MarketplaceListing[]>(
      STORAGE_KEYS.MARKETPLACE_USER_LISTINGS,
      []
    );
    const created: MarketplaceListing = {
      ...input,
      id: generateId("ulst"),
      verifiedBadgeNote: "Saved locally (browser only)",
    };
    writeStorage(STORAGE_KEYS.MARKETPLACE_USER_LISTINGS, [created, ...existing]);
    return resolveAsync(created);
  },

  async getMandiIntelligence(): Promise<{
    referenceNote: string;
    lastReferenceDate: string;
    prices: MandiPriceRow[];
    trends: CommodityPriceTrend[];
  }> {
    return resolveAsync({
      referenceNote: mandiData.referenceNote,
      lastReferenceDate: mandiData.lastReferenceDate,
      prices: mandiData.prices as MandiPriceRow[],
      trends: mandiData.trends as CommodityPriceTrend[],
    });
  },

  async listSchemes(): Promise<GovernmentScheme[]> {
    return resolveAsync(schemesData as GovernmentScheme[]);
  },

  async listHealthLogs(): Promise<HealthObservationRecord[]> {
    return resolveAsync(
      readStorage<HealthObservationRecord[]>(STORAGE_KEYS.HEALTH_LOGS, [])
    );
  },

  async saveHealthLog(
    record: Omit<HealthObservationRecord, "id" | "uploadedAt">
  ): Promise<HealthObservationRecord[]> {
    const existing = await this.listHealthLogs();
    const created: HealthObservationRecord = {
      ...record,
      id: generateId("hl"),
      uploadedAt: new Date().toISOString(),
    };
    const next = [created, ...existing].slice(0, 20);
    writeStorage(STORAGE_KEYS.HEALTH_LOGS, next);
    return resolveAsync(next);
  },
};
