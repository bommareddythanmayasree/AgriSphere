import { STORAGE_KEYS } from "@/lib/constants";
import { generateId } from "@/lib/utils";
import { SoilGridsSnapshot, SoilTestRecord, StorageBatch } from "@/types";
import { readStorage, resolveAsync, writeStorage } from "./storage";

const SOIL_KEY = "agrisphere_v2_soil_tests";
const STORAGE_KEY = "agrisphere_v2_storage_batches";

export const soilService = {
  async listSoilTests(farmId?: string): Promise<SoilTestRecord[]> {
    const all = readStorage<SoilTestRecord[]>(SOIL_KEY, []);
    return resolveAsync(farmId ? all.filter((r) => r.farmId === farmId) : all);
  },

  async saveSoilTest(input: Omit<SoilTestRecord, "id" | "provenance">): Promise<SoilTestRecord[]> {
    const all = readStorage<SoilTestRecord[]>(SOIL_KEY, []);
    const created: SoilTestRecord = {
      ...input,
      id: generateId("soil"),
      provenance: {
        origin: "farmer_entered",
        source: input.labName?.trim() || "Farmer Soil Health Card / Lab Report",
        timestamp: new Date().toISOString(),
      },
    };
    const next = [created, ...all];
    writeStorage(SOIL_KEY, next);
    return resolveAsync(next);
  },

  async deleteSoilTest(id: string): Promise<SoilTestRecord[]> {
    const all = readStorage<SoilTestRecord[]>(SOIL_KEY, []);
    const next = all.filter((r) => r.id !== id);
    writeStorage(SOIL_KEY, next);
    return resolveAsync(next);
  },

  async lookupSoilGrids(lat: number, lng: number): Promise<SoilGridsSnapshot | null> {
    try {
      const res = await fetch(`/api/soil-lookup?lat=${lat}&lng=${lng}`);
      if (!res.ok) return null;
      return (await res.json()) as SoilGridsSnapshot;
    } catch {
      return null;
    }
  },

  async listStorageBatches(farmId?: string): Promise<StorageBatch[]> {
    const all = readStorage<StorageBatch[]>(STORAGE_KEY, []);
    return resolveAsync(farmId ? all.filter((b) => b.farmId === farmId) : all);
  },

  async saveStorageBatch(input: Omit<StorageBatch, "id">): Promise<StorageBatch[]> {
    const all = readStorage<StorageBatch[]>(STORAGE_KEY, []);
    const created: StorageBatch = { ...input, id: generateId("batch") };
    const next = [created, ...all];
    writeStorage(STORAGE_KEY, next);
    return resolveAsync(next);
  },

  async deleteStorageBatch(id: string): Promise<StorageBatch[]> {
    const all = readStorage<StorageBatch[]>(STORAGE_KEY, []);
    const next = all.filter((b) => b.id !== id);
    writeStorage(STORAGE_KEY, next);
    return resolveAsync(next);
  },
};

export { STORAGE_KEYS };
