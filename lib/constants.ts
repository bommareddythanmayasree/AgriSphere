export interface SimpleNavItem {
  key: "home" | "farm" | "health" | "weather" | "advice" | "more";
  href: string;
  icon: string;
}

export const PRIMARY_NAV_ITEMS: SimpleNavItem[] = [
  { key: "home", href: "/", icon: "Home" },
  { key: "farm", href: "/farms", icon: "MapPin" },
  { key: "health", href: "/crop-health", icon: "Leaf" },
  { key: "weather", href: "/weather", icon: "CloudSun" },
  { key: "advice", href: "/assistant", icon: "MessageCircle" },
  { key: "more", href: "/more", icon: "LayoutGrid" },
];

export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Telangana",
  "Maharashtra",
  "Karnataka",
  "Tamil Nadu",
  "Madhya Pradesh",
  "Gujarat",
  "Punjab",
  "Haryana",
  "Rajasthan",
  "Uttar Pradesh",
  "Bihar",
  "Odisha",
  "West Bengal",
] as const;

export const STORAGE_KEYS = {
  FARMS: "agrisphere_v2_farms",
  SELECTED_FARM_ID: "agrisphere_v2_selected_farm",
  ACTIVITIES: "agrisphere_v2_activities",
  LEDGER: "agrisphere_v2_ledger",
  IRRIGATION_PLANS: "agrisphere_v2_irrigation",
  PREFERENCES: "agrisphere_v2_preferences",
  HEALTH_LOGS: "agrisphere_v2_health_logs",
  ASSISTANT_MESSAGES: "agrisphere_v2_assistant_msgs",
  LAST_CROP_RECOMMENDATION: "agrisphere_v2_last_crop_rec",
  SIMULATOR_HANDOFF: "agrisphere_v2_simulator_handoff",
  LAST_SIMULATION_CONTEXT: "agrisphere_v2_last_sim_context",
  MARKETPLACE_USER_LISTINGS: "agrisphere_v2_user_listings",
} as const;
