export type SchemeCategory =
  | "Income Support"
  | "Crop Insurance"
  | "Irrigation"
  | "Soil & Inputs"
  | "Credit & Finance"
  | "Market Access";

export interface GovernmentScheme {
  id: string;
  code: string;
  name: string;
  ministry: string;
  category: SchemeCategory;
  scope: "Central" | "State";
  summary: string;
  keyBenefit: string;
  eligibility: string[];
  documentsRequired: string[];
  officialUrl: string;
  applicationMode: string;
}

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  isDemoResponse?: boolean;
  farmContextSummary?: string;
  agentsConsulted?: { agent: string; role: string; status: "used" | "skipped"; summary: string }[];
  uncertaintyNote?: string;
  provenanceSource?: string;
  providerUsed?: "gemini" | "deterministic_agents";
  modelUsed?: string;
}

export type AppLanguage = "en" | "te";

export interface FarmerPreferences {
  farmerName: string;
  countryCode?: string;
  language: AppLanguage;
  preferredLanguage: "English" | "Telugu" | "Hindi" | "Marathi";
  areaUnit: "acres" | "hectares";
  currencyDisplay: "INR" | "INR_SHORT";
  defaultFarmId: string;
  showSampleDataNotices: boolean;
  enableMapBasemapTiles: boolean;
  notifications: {
    weatherAlerts: boolean;
    irrigationReminders: boolean;
    cropHealthChecks: boolean;
    schemeDeadlines: boolean;
  };
}
