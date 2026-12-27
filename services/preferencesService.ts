import { STORAGE_KEYS } from "@/lib/constants";
import { AppLanguage, FarmerPreferences } from "@/types";
import { readStorage, removeStorage, writeStorage } from "./storage";

export const DEFAULT_PREFERENCES: FarmerPreferences = {
  farmerName: "Ramesh Reddy",
  language: "en",
  preferredLanguage: "English",
  areaUnit: "acres",
  currencyDisplay: "INR",
  defaultFarmId: "farm_guntur_01",
  showSampleDataNotices: true,
  enableMapBasemapTiles: true,
  notifications: {
    weatherAlerts: true,
    irrigationReminders: true,
    cropHealthChecks: true,
    schemeDeadlines: true,
  },
};

export const preferencesService = {
  getPreferences(): FarmerPreferences {
    const saved = readStorage<Partial<FarmerPreferences> | null>(
      STORAGE_KEYS.PREFERENCES,
      null
    );
    if (!saved) return DEFAULT_PREFERENCES;
    const lang: AppLanguage = saved.language === "te" ? "te" : "en";
    return {
      ...DEFAULT_PREFERENCES,
      ...saved,
      language: lang,
      notifications: {
        ...DEFAULT_PREFERENCES.notifications,
        ...(saved.notifications ?? {}),
      },
    };
  },

  savePreferences(prefs: FarmerPreferences): FarmerPreferences {
    writeStorage(STORAGE_KEYS.PREFERENCES, prefs);
    return prefs;
  },

  clearAllLocalData(): void {
    Object.values(STORAGE_KEYS).forEach((key) => removeStorage(key));
  },
};
