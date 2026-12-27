export interface RegionConfig {
  code: string;
  name: string;
  currency: "INR" | "USD" | "KES" | "BRL" | "EUR";
  currencySymbol: string;
  defaultUnit: "acres" | "hectares";
  defaultCenter: { lat: number; lng: number };
  seasons: string[];
  agExtensionName: string;
}

export const GLOBAL_REGIONS: RegionConfig[] = [
  {
    code: "IN",
    name: "India",
    currency: "INR",
    currencySymbol: "₹",
    defaultUnit: "acres",
    defaultCenter: { lat: 16.4307, lng: 80.5682 },
    seasons: ["Kharif", "Rabi", "Zaid"],
    agExtensionName: "Krishi Vigyan Kendra (KVK)",
  },
  {
    code: "KE",
    name: "Kenya",
    currency: "KES",
    currencySymbol: "KSh",
    defaultUnit: "acres",
    defaultCenter: { lat: -0.0917, lng: 34.768 },
    seasons: ["Long Rains", "Short Rains"],
    agExtensionName: "County Agricultural Extension Office",
  },
  {
    code: "US",
    name: "United States",
    currency: "USD",
    currencySymbol: "$",
    defaultUnit: "acres",
    defaultCenter: { lat: 41.878, lng: -93.0977 },
    seasons: ["Spring", "Summer", "Autumn"],
    agExtensionName: "USDA Cooperative Extension Service",
  },
  {
    code: "BR",
    name: "Brazil",
    currency: "BRL",
    currencySymbol: "R$",
    defaultUnit: "hectares",
    defaultCenter: { lat: -15.7939, lng: -47.8828 },
    seasons: ["Safra", "Safrinha"],
    agExtensionName: "EMATER / Embrapa Extension",
  },
  {
    code: "GLOBAL",
    name: "Other Region",
    currency: "USD",
    currencySymbol: "$",
    defaultUnit: "hectares",
    defaultCenter: { lat: 10.0, lng: 15.0 },
    seasons: ["Wet", "Dry"],
    agExtensionName: "Local Agricultural Extension Officer",
  },
];

export function getRegionConfig(code?: string): RegionConfig {
  return GLOBAL_REGIONS.find((r) => r.code === code) ?? GLOBAL_REGIONS[0];
}
