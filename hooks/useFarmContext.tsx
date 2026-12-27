"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { STORAGE_KEYS } from "@/lib/constants";
import {
  DEFAULT_PREFERENCES,
  farmService,
  preferencesService,
  readStorage,
  writeStorage,
} from "@/services";
import {
  AppLanguage,
  CreateFarmInput,
  Farm,
  FarmActivity,
  FarmerPreferences,
  FieldPlot,
  GeoPoint,
} from "@/types";

interface FarmContextValue {
  farms: Farm[];
  selectedFarm: Farm | null;
  selectedFarmId: string;
  activities: FarmActivity[];
  preferences: FarmerPreferences;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  hydrated: boolean;
  selectFarm: (id: string) => void;
  createFarm: (input: CreateFarmInput) => Promise<Farm>;
  updateFarm: (id: string, patch: Partial<Omit<Farm, "id" | "createdAt">>) => Promise<void>;
  updateFarmBoundary: (id: string, boundary: GeoPoint[], areaAcres: number, center: GeoPoint) => Promise<void>;
  addFieldPlot: (farmId: string, field: Omit<FieldPlot, "id">) => Promise<void>;
  deleteFieldPlot: (farmId: string, fieldId: string) => Promise<void>;
  deleteFarm: (id: string) => Promise<boolean>;
  addActivity: (input: Omit<FarmActivity, "id">) => Promise<void>;
  toggleActivityStatus: (id: string) => Promise<void>;
  updatePreferences: (prefs: FarmerPreferences) => void;
  resetAllDemoData: () => Promise<void>;
  refresh: () => Promise<void>;
}

const FarmContext = createContext<FarmContextValue | null>(null);

export function FarmProvider({ children }: { children: React.ReactNode }) {
  const [farms, setFarms] = useState<Farm[]>([]);
  const [activities, setActivities] = useState<FarmActivity[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState<string>("");
  const [preferences, setPreferences] = useState<FarmerPreferences>(DEFAULT_PREFERENCES);
  const [hydrated, setHydrated] = useState(false);

  const loadAll = useCallback(async () => {
    const [loadedFarms, loadedActivities] = await Promise.all([
      farmService.listFarms(),
      farmService.listActivities(),
    ]);
    const loadedPrefs = preferencesService.getPreferences();
    const savedId = readStorage<string>(STORAGE_KEYS.SELECTED_FARM_ID, "");
    const resolvedId =
      loadedFarms.find((f) => f.id === savedId)?.id ??
      loadedFarms.find((f) => f.id === loadedPrefs.defaultFarmId)?.id ??
      loadedFarms[0]?.id ??
      "";

    setFarms(loadedFarms);
    setActivities(loadedActivities);
    setPreferences(loadedPrefs);
    setSelectedFarmId(resolvedId);
    setHydrated(true);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selectFarm = useCallback((id: string) => {
    setSelectedFarmId(id);
    writeStorage(STORAGE_KEYS.SELECTED_FARM_ID, id);
  }, []);

  const createFarm = useCallback(async (input: CreateFarmInput) => {
    const created = await farmService.createFarm(input);
    const updated = await farmService.listFarms();
    setFarms(updated);
    setSelectedFarmId(created.id);
    writeStorage(STORAGE_KEYS.SELECTED_FARM_ID, created.id);
    return created;
  }, []);

  const updateFarm = useCallback(
    async (id: string, patch: Partial<Omit<Farm, "id" | "createdAt">>) => {
      await farmService.updateFarm(id, patch);
      setFarms(await farmService.listFarms());
    },
    []
  );

  const updateFarmBoundary = useCallback(
    async (id: string, boundary: GeoPoint[], areaAcres: number, center: GeoPoint) => {
      await farmService.updateFarmBoundary(id, boundary, areaAcres, center);
      setFarms(await farmService.listFarms());
    },
    []
  );

  const addFieldPlot = useCallback(async (farmId: string, field: Omit<FieldPlot, "id">) => {
    await farmService.addFieldPlot(farmId, field);
    setFarms(await farmService.listFarms());
  }, []);

  const deleteFieldPlot = useCallback(async (farmId: string, fieldId: string) => {
    await farmService.deleteFieldPlot(farmId, fieldId);
    setFarms(await farmService.listFarms());
  }, []);

  const deleteFarm = useCallback(
    async (id: string) => {
      const ok = await farmService.deleteFarm(id);
      if (ok) {
        const nextFarms = await farmService.listFarms();
        setFarms(nextFarms);
        if (selectedFarmId === id && nextFarms[0]) {
          selectFarm(nextFarms[0].id);
        }
      }
      return ok;
    },
    [selectedFarmId, selectFarm]
  );

  const addActivity = useCallback(async (input: Omit<FarmActivity, "id">) => {
    await farmService.createActivity(input);
    setActivities(await farmService.listActivities());
  }, []);

  const toggleActivityStatus = useCallback(async (id: string) => {
    const next = await farmService.toggleActivityStatus(id);
    setActivities(next);
  }, []);

  const updatePreferences = useCallback((prefs: FarmerPreferences) => {
    const saved = preferencesService.savePreferences(prefs);
    setPreferences(saved);
  }, []);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setPreferences((prev) => {
      const next: FarmerPreferences = {
        ...prev,
        language: lang,
        preferredLanguage: lang === "te" ? "Telugu" : "English",
      };
      return preferencesService.savePreferences(next);
    });
  }, []);

  const resetAllDemoData = useCallback(async () => {
    preferencesService.clearAllLocalData();
    await loadAll();
  }, [loadAll]);

  const selectedFarm = useMemo(
    () => farms.find((f) => f.id === selectedFarmId) ?? farms[0] ?? null,
    [farms, selectedFarmId]
  );

  const value = useMemo<FarmContextValue>(
    () => ({
      farms,
      selectedFarm,
      selectedFarmId,
      activities,
      preferences,
      language: preferences.language,
      setLanguage,
      hydrated,
      selectFarm,
      createFarm,
      updateFarm,
      updateFarmBoundary,
      addFieldPlot,
      deleteFieldPlot,
      deleteFarm,
      addActivity,
      toggleActivityStatus,
      updatePreferences,
      resetAllDemoData,
      refresh: loadAll,
    }),
    [
      farms,
      selectedFarm,
      selectedFarmId,
      activities,
      preferences,
      setLanguage,
      hydrated,
      selectFarm,
      createFarm,
      updateFarm,
      updateFarmBoundary,
      addFieldPlot,
      deleteFieldPlot,
      deleteFarm,
      addActivity,
      toggleActivityStatus,
      updatePreferences,
      resetAllDemoData,
      loadAll,
    ]
  );

  return <FarmContext.Provider value={value}>{children}</FarmContext.Provider>;
}

export function useFarmContext(): FarmContextValue {
  const ctx = useContext(FarmContext);
  if (!ctx) {
    throw new Error("useFarmContext must be used inside FarmProvider");
  }
  return ctx;
}
