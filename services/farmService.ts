import farmsSeed from "@/data/farms.seed.json";
import activitiesSeed from "@/data/activities.seed.json";
import { STORAGE_KEYS } from "@/lib/constants";
import { generateId } from "@/lib/utils";
import {
  CreateFarmInput,
  Farm,
  FarmActivity,
  FarmHistoryEvent,
  FieldPlot,
  GeoPoint,
} from "@/types";
import { readStorage, resolveAsync, writeStorage } from "./storage";

const DEFAULT_FARMS = farmsSeed as Farm[];
const DEFAULT_ACTIVITIES = activitiesSeed as FarmActivity[];

const LEGACY_DEMO_CENTER = { lat: 16.4307, lng: 80.5682 };

function migrateLegacyDemoFarm(farms: Farm[]): Farm[] {
  const seedDemo = DEFAULT_FARMS.find((f) => f.id === "farm_guntur_01");
  if (!seedDemo) return farms;
  let changed = false;
  const next = farms.map((farm) => {
    const isUnmodifiedLegacyDemo =
      farm.id === "farm_guntur_01" &&
      farm.isSample === true &&
      Math.abs(farm.center.lat - LEGACY_DEMO_CENTER.lat) < 0.0002 &&
      Math.abs(farm.center.lng - LEGACY_DEMO_CENTER.lng) < 0.0002;
    if (!isUnmodifiedLegacyDemo) return farm;
    changed = true;
    return {
      ...farm,
      village: seedDemo.village,
      totalAreaAcres: seedDemo.totalAreaAcres,
      waterSource: seedDemo.waterSource,
      center: seedDemo.center,
      boundary: seedDemo.boundary,
      updatedAt: seedDemo.updatedAt,
    };
  });
  if (changed) {
    writeStorage(STORAGE_KEYS.FARMS, next);
  }
  return next;
}

function getStoredFarms(): Farm[] {
  const stored = readStorage<Farm[] | null>(STORAGE_KEYS.FARMS, null);
  if (stored === null || !Array.isArray(stored)) {
    return DEFAULT_FARMS;
  }
  return migrateLegacyDemoFarm(stored);
}

function getStoredActivities(): FarmActivity[] {
  const stored = readStorage<FarmActivity[] | null>(STORAGE_KEYS.ACTIVITIES, null);
  if (!stored || !Array.isArray(stored)) {
    return DEFAULT_ACTIVITIES;
  }
  return stored;
}

export const farmService = {
  async listFarms(): Promise<Farm[]> {
    return resolveAsync(getStoredFarms());
  },

  async getFarmById(id: string): Promise<Farm | null> {
    const farms = getStoredFarms();
    return resolveAsync(farms.find((f) => f.id === id) ?? null);
  },

  async createFarm(input: CreateFarmInput): Promise<Farm> {
    const farms = getStoredFarms();
    const now = new Date().toISOString();
    const newFarm: Farm = {
      id: generateId("farm"),
      ...input,
      fields: [],
      history: [
        {
          id: generateId("hist"),
          date: now.slice(0, 10),
          season: "Rabi",
          year: new Date().getFullYear(),
          title: "Farm profile created locally",
          description: `Registered ${input.name} (${input.totalAreaAcres} acres) with boundary coordinates stored in browser localStorage.`,
          type: "Boundary",
        },
      ],
      establishedYear: new Date().getFullYear(),
      isSample: false,
      createdAt: now,
      updatedAt: now,
    };
    const updated = [newFarm, ...farms];
    writeStorage(STORAGE_KEYS.FARMS, updated);
    return resolveAsync(newFarm);
  },

  async updateFarm(id: string, patch: Partial<Omit<Farm, "id" | "createdAt">>): Promise<Farm | null> {
    const farms = getStoredFarms();
    const idx = farms.findIndex((f) => f.id === id);
    if (idx === -1) return resolveAsync(null);
    const updatedFarm: Farm = {
      ...farms[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    const next = [...farms];
    next[idx] = updatedFarm;
    writeStorage(STORAGE_KEYS.FARMS, next);
    return resolveAsync(updatedFarm);
  },

  async updateFarmBoundary(id: string, boundary: GeoPoint[], totalAreaAcres: number, center: GeoPoint): Promise<Farm | null> {
    const farms = getStoredFarms();
    const idx = farms.findIndex((f) => f.id === id);
    if (idx === -1) return resolveAsync(null);
    const historyEvent: FarmHistoryEvent = {
      id: generateId("hist"),
      date: new Date().toISOString().slice(0, 10),
      season: "Rabi",
      year: new Date().getFullYear(),
      title: "Farm boundary updated",
      description: `Boundary polygon adjusted (${boundary.length} points, ~${totalAreaAcres} acres computed).`,
      type: "Boundary",
    };
    return this.updateFarm(id, {
      boundary,
      center,
      totalAreaAcres,
      history: [historyEvent, ...farms[idx].history],
    });
  },

  async addFieldPlot(farmId: string, field: Omit<FieldPlot, "id">): Promise<Farm | null> {
    const farms = getStoredFarms();
    const farm = farms.find((f) => f.id === farmId);
    if (!farm) return resolveAsync(null);
    const newField: FieldPlot = { ...field, id: generateId("fld") };
    const historyEvent: FarmHistoryEvent = {
      id: generateId("hist"),
      date: new Date().toISOString().slice(0, 10),
      season: field.season,
      year: new Date().getFullYear(),
      title: `Field added: ${field.name}`,
      description: `Assigned ${field.cropName} (${field.variety}) across ${field.areaAcres} acres.`,
      type: "Input",
    };
    return this.updateFarm(farmId, {
      fields: [...farm.fields, newField],
      history: [historyEvent, ...farm.history],
    });
  },

  async deleteFieldPlot(farmId: string, fieldId: string): Promise<Farm | null> {
    const farms = getStoredFarms();
    const farm = farms.find((f) => f.id === farmId);
    if (!farm) return resolveAsync(null);
    return this.updateFarm(farmId, {
      fields: farm.fields.filter((f) => f.id !== fieldId),
    });
  },

  async deleteFarm(id: string): Promise<boolean> {
    const farms = getStoredFarms();
    const next = farms.filter((f) => f.id !== id);
    writeStorage(STORAGE_KEYS.FARMS, next);
    return resolveAsync(true);
  },

  async listActivities(farmId?: string): Promise<FarmActivity[]> {
    const all = getStoredActivities();
    return resolveAsync(farmId ? all.filter((a) => a.farmId === farmId) : all);
  },

  async createActivity(input: Omit<FarmActivity, "id">): Promise<FarmActivity> {
    const all = getStoredActivities();
    const created: FarmActivity = { ...input, id: generateId("act") };
    writeStorage(STORAGE_KEYS.ACTIVITIES, [created, ...all]);
    return resolveAsync(created);
  },

  async toggleActivityStatus(id: string): Promise<FarmActivity[]> {
    const all = getStoredActivities();
    const next: FarmActivity[] = all.map((a) =>
      a.id === id
        ? { ...a, status: a.status === "Completed" ? "Scheduled" : "Completed" }
        : a
    );
    writeStorage(STORAGE_KEYS.ACTIVITIES, next);
    return resolveAsync(next);
  },

  async resetDemoFarms(): Promise<Farm[]> {
    writeStorage(STORAGE_KEYS.FARMS, DEFAULT_FARMS);
    writeStorage(STORAGE_KEYS.ACTIVITIES, DEFAULT_ACTIVITIES);
    return resolveAsync(DEFAULT_FARMS);
  },
};
