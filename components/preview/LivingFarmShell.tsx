"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  ArrowLeft,
  BarChart3,
  Bell,
  CheckSquare,
  ChevronDown,
  CloudSun,
  Droplets,
  FlaskConical,
  Home,
  Landmark,
  MapPin,
  Menu,
  MessageCircle,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Settings,
  ShieldPlus,
  SlidersHorizontal,
  Sprout,
  Store,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { LivingFarmBackdrop } from "@/components/preview/LivingFarmBackdrop";
import { StartupIntro } from "@/components/shared/StartupIntro";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFarmContext } from "@/hooks";
import { cn } from "@/lib/utils";

interface SidebarItem {
  path: string;
  labelEn: string;
  labelTe: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface SidebarCategory {
  id: string;
  titleEn: string;
  titleTe: string;
  defaultOpen: boolean;
  items: SidebarItem[];
}

// Consolidated, non-redundant agricultural sidebar IA (no duplicate entries)
const NAV_CATEGORIES: SidebarCategory[] = [
  {
    id: "overview",
    titleEn: "Overview",
    titleTe: "సారాంశం",
    defaultOpen: true,
    items: [
      { path: "", labelEn: "Home", labelTe: "హోమ్", icon: Home },
    ],
  },
  {
    id: "my-farm",
    titleEn: "My Farm",
    titleTe: "నా పొలం",
    defaultOpen: true,
    items: [
      { path: "/farms", labelEn: "Farm Management & Map", labelTe: "పొలాలు & మ్యాప్", icon: MapPin },
    ],
  },
  {
    id: "crop-intelligence",
    titleEn: "Crop Intelligence",
    titleTe: "పంట మేధస్సు",
    defaultOpen: true,
    items: [
      { path: "/crop-intelligence", labelEn: "Crop Recommendation", labelTe: "పంటల సూచన", icon: Sprout },
      { path: "/crop-health", labelEn: "Crop Health", labelTe: "పంట ఆరోగ్యం", icon: ShieldPlus },
      { path: "/soil", labelEn: "Soil Reports", labelTe: "మట్టి నివేదికలు", icon: FlaskConical },
    ],
  },
  {
    id: "operations",
    titleEn: "Farm Operations",
    titleTe: "పొలం కార్యకలాపాలు",
    defaultOpen: true,
    items: [
      { path: "/irrigation", labelEn: "Irrigation", labelTe: "నీటిపారుదల", icon: Droplets },
      { path: "/weather", labelEn: "Weather & Climate", labelTe: "వాతావరణం", icon: CloudSun },
    ],
  },
  {
    id: "predict-plan",
    titleEn: "Predict & Plan",
    titleTe: "అంచనా & ప్రణాళిక",
    defaultOpen: true,
    items: [
      { path: "/yield-forecast", labelEn: "Yield & Harvest Intelligence", labelTe: "దిగుబడి & కోత", icon: TrendingUp },
      { path: "/simulate", labelEn: "What-if Simulator", labelTe: "సిమ్యులేటర్", icon: SlidersHorizontal },
      { path: "/tasks", labelEn: "Farm Tasks & Alerts", labelTe: "పనులు & అలర్ట్స్", icon: CheckSquare },
      { path: "/finance", labelEn: "Farm Economics", labelTe: "ఆర్థిక లెక్కలు", icon: Wallet },
    ],
  },
  {
    id: "market",
    titleEn: "Markets & Selling",
    titleTe: "మార్కెట్లు & అమ్మకాలు",
    defaultOpen: false,
    items: [
      { path: "/market-intelligence", labelEn: "Markets & Selling", labelTe: "మార్కెట్లు & అమ్మకాలు", icon: BarChart3 },
      { path: "/schemes", labelEn: "Govt Schemes", labelTe: "ప్రభుత్వ పథకాలు", icon: Landmark },
    ],
  },
  {
    id: "assistance",
    titleEn: "Assistance",
    titleTe: "సహాయం",
    defaultOpen: true,
    items: [
      { path: "/assistant", labelEn: "AI Farm Assistant", labelTe: "AI సహాయకుడు", icon: MessageCircle },
    ],
  },
  {
    id: "preferences",
    titleEn: "Preferences",
    titleTe: "ప్రాధాన్యతలు",
    defaultOpen: false,
    items: [
      { path: "/settings", labelEn: "Settings & Profile", labelTe: "సెట్టింగ్‌లు & ప్రొఫైల్", icon: Settings },
    ],
  },
];

const MOBILE_BOTTOM_ITEMS: SidebarItem[] = [
  { path: "", labelEn: "Home", labelTe: "హోమ్", icon: Home },
  { path: "/farms", labelEn: "My Farm", labelTe: "నా పొలం", icon: MapPin },
  { path: "/crop-health", labelEn: "Crop Health", labelTe: "పంట ఆరోగ్యం", icon: ShieldPlus },
  { path: "/weather", labelEn: "Weather", labelTe: "వాతావరణం", icon: CloudSun },
  { path: "/assistant", labelEn: "Assistant", labelTe: "AI సహాయకుడు", icon: MessageCircle },
];

const GROUPS_STORAGE_KEY = "agrisphere_sidebar_groups_v1";
const COLLAPSED_STORAGE_KEY = "agrisphere_sidebar_collapsed_v1";

function buildDefaultOpenMap(): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const cat of NAV_CATEGORIES) {
    map[cat.id] = cat.defaultOpen;
  }
  return map;
}

function resolveHref(basePrefix: string, path: string): string {
  const full = `${basePrefix}${path}`;
  return full || "/";
}

function isRouteActive(href: string, basePrefix: string, pathname: string): boolean {
  const homeHref = basePrefix || "/";
  if (href === homeHref) return pathname === homeHref;
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface LivingFarmShellProps {
  children: React.ReactNode;
  mode?: "app" | "preview";
}

export function LivingFarmShell({ children, mode = "preview" }: LivingFarmShellProps) {
  const isPreview = mode === "preview";
  const basePrefix = isPreview ? "/preview" : "";
  const homeHref = basePrefix || "/";
  const tasksHref = resolveHref(basePrefix, "/tasks");

  const pathname = usePathname() || "/";
  const { farms, selectedFarmId, selectFarm, language, setLanguage, hydrated, activities } =
    useFarmContext();
  const isTe = language === "te";
  const [motionRunning, setMotionRunning] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(buildDefaultOpenMap);

  const pendingAlerts = activities.filter((a) => a.status !== "Completed").length;

  // Restore saved group expand/collapse & desktop rail collapsed state on mount
  useEffect(() => {
    try {
      const rawGroups = window.localStorage.getItem(GROUPS_STORAGE_KEY);
      if (rawGroups) {
        const parsed = JSON.parse(rawGroups) as Record<string, boolean>;
        if (parsed && typeof parsed === "object") {
          setOpenGroups((prev) => ({ ...prev, ...parsed }));
        }
      }
      const rawCollapsed = window.localStorage.getItem(COLLAPSED_STORAGE_KEY);
      if (rawCollapsed === "true") {
        setCollapsed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSED_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      // Notify MapLibre maps and Recharts containers to recalculate cleanly after CSS width transition
      window.setTimeout(() => {
        window.dispatchEvent(new Event("resize"));
      }, 280);
      return next;
    });
  }

  // Always auto-expand the category containing the active route
  useEffect(() => {
    const activeCat = NAV_CATEGORIES.find((cat) =>
      cat.items.some((item) => isRouteActive(resolveHref(basePrefix, item.path), basePrefix, pathname))
    );
    if (!activeCat) return;
    setOpenGroups((prev) => {
      if (prev[activeCat.id]) return prev;
      return { ...prev, [activeCat.id]: true };
    });
  }, [pathname, basePrefix]);

  function toggleGroup(id: string) {
    setOpenGroups((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  function renderSidebarContent(isRailCollapsed: boolean) {
    return (
      <div className="flex h-full flex-col relative overflow-hidden">
        {/* Brand + desktop collapse/expand toggle */}
        <div
          className={cn(
            "relative z-20 flex border-b border-white/10",
            isRailCollapsed
              ? "flex-col items-center gap-2.5 px-2 pt-4 pb-3"
              : "items-center justify-between gap-2 px-4 pt-5 pb-3.5"
          )}
        >
          <Link
            href={homeHref}
            className={cn("flex items-center gap-2.5 min-w-0", isRailCollapsed && "justify-center")}
            onClick={() => setDrawerOpen(false)}
            aria-label="AgriSphere Home"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-lime-200 via-emerald-400 to-emerald-700 text-forest-950 shadow-md shadow-emerald-950/60">
              <Sprout className="h-5 w-5 stroke-[2.3]" />
            </div>
            {!isRailCollapsed && (
              <div className="leading-tight min-w-0">
                <div className="text-[17px] font-bold tracking-tight text-white truncate">
                  AgriSphere
                </div>
                <div className="text-[10.5px] font-medium text-emerald-200/75 truncate">
                  {isTe ? "స్మార్ట్ ఫార్మింగ్ ప్లాట్‌ఫారమ్" : "Smart Farming Platform"}
                </div>
              </div>
            )}
          </Link>

          {/* Desktop panel collapse / expand toggle */}
          <Tooltip.Root delayDuration={180}>
            <Tooltip.Trigger asChild>
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label={isRailCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-expanded={!isRailCollapsed}
                className="hidden lg:inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-emerald-200/80 hover:text-white hover:bg-white/10 transition-colors"
              >
                {isRailCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content
                side="right"
                sideOffset={10}
                className="z-[100] rounded-lg border border-emerald-200/20 bg-[#052317] px-2.5 py-1.5 text-xs font-semibold text-white shadow-xl"
              >
                {isRailCollapsed
                  ? isTe ? "సైడ్‌బార్ విస్తరించండి" : "Expand sidebar"
                  : isTe ? "సైడ్‌బార్ కుదించండి" : "Collapse sidebar"}
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>

          {/* Mobile drawer close button */}
          <button
            type="button"
            className="lg:hidden rounded-lg p-1.5 text-emerald-100 hover:bg-white/10"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Categorized, collapsible navigation on clean matte forest background */}
        <nav
          aria-label={isPreview ? "Living Farm Preview Navigation" : "Primary navigation"}
          className={cn(
            "relative z-20 flex-1 overflow-y-auto overflow-x-hidden py-3",
            isRailCollapsed ? "px-2 space-y-1.5" : "px-2.5 space-y-2"
          )}
        >
          {NAV_CATEGORIES.map((category, catIdx) => {
            const isOpen = !!openGroups[category.id];
            const hasActiveChild = category.items.some((item) =>
              isRouteActive(resolveHref(basePrefix, item.path), basePrefix, pathname)
            );

            // In collapsed rail mode: keep ALL icons visible, aligned, with hairline group separators and hover tooltips
            if (isRailCollapsed) {
              return (
                <div
                  key={category.id}
                  className={cn(
                    "space-y-1",
                    catIdx > 0 && "pt-1.5 border-t border-white/[0.08]"
                  )}
                >
                  {category.items.map((item) => {
                    const Icon = item.icon;
                    const href = resolveHref(basePrefix, item.path);
                    const active = isRouteActive(href, basePrefix, pathname);
                    const label = isTe ? item.labelTe : item.labelEn;
                    return (
                      <Tooltip.Root key={href} delayDuration={120}>
                        <Tooltip.Trigger asChild>
                          <Link
                            href={href}
                            aria-label={label}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "relative mx-auto flex h-10 w-10 items-center justify-center rounded-xl transition-all duration-150",
                              active
                                ? "lf-nav-active"
                                : "text-emerald-100/80 hover:bg-white/[0.10] hover:text-white"
                            )}
                          >
                            <Icon
                              className={cn(
                                "h-[18px] w-[18px] shrink-0 transition-colors",
                                active ? "text-forest-950" : "text-emerald-200/85"
                              )}
                            />
                            {item.path === "/tasks" && pendingAlerts > 0 && (
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "absolute top-1 right-1 h-2 w-2 rounded-full ring-2 ring-[#052016]",
                                  active ? "bg-forest-950" : "bg-amber-400"
                                )}
                              />
                            )}
                          </Link>
                        </Tooltip.Trigger>
                        <Tooltip.Portal>
                          <Tooltip.Content
                            side="right"
                            sideOffset={12}
                            className="z-[100] flex items-center gap-2 rounded-lg border border-emerald-200/20 bg-[#052317] px-3 py-1.5 text-xs font-semibold text-white shadow-xl"
                          >
                            <span>{label}</span>
                            {item.path === "/tasks" && pendingAlerts > 0 && (
                              <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-forest-950 tabular-nums">
                                {pendingAlerts}
                              </span>
                            )}
                          </Tooltip.Content>
                        </Tooltip.Portal>
                      </Tooltip.Root>
                    );
                  })}
                </div>
              );
            }

            return (
              <div key={category.id} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => toggleGroup(category.id)}
                  aria-expanded={isOpen}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.09em] transition-colors",
                    hasActiveChild
                      ? "text-lime-200/95"
                      : "text-emerald-200/55 hover:text-emerald-100/90 hover:bg-white/[0.04]"
                  )}
                >
                  <span className="truncate">{isTe ? category.titleTe : category.titleEn}</span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 shrink-0 transition-transform duration-200",
                      isOpen ? "rotate-0" : "-rotate-90"
                    )}
                  />
                </button>

                <div className="lf-group-panel" data-open={isOpen ? "true" : "false"}>
                  <div className="lf-group-inner space-y-0.5 pt-0.5">
                    {category.items.map((item) => {
                      const Icon = item.icon;
                      const href = resolveHref(basePrefix, item.path);
                      const active = isRouteActive(href, basePrefix, pathname);
                      return (
                        <Link
                          key={href}
                          href={href}
                          onClick={() => setDrawerOpen(false)}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex items-center gap-2.5 rounded-xl px-3 py-[6.5px] text-[12.5px] font-semibold transition-all duration-150",
                            active
                              ? "lf-nav-active"
                              : "text-emerald-50/85 hover:bg-white/[0.08] hover:text-white"
                          )}
                        >
                          <Icon
                            className={cn(
                              "h-[15px] w-[15px] shrink-0 transition-colors",
                              active ? "text-forest-950" : "text-emerald-300/80"
                            )}
                          />
                          <span className="truncate">{isTe ? item.labelTe : item.labelEn}</span>
                          {item.path === "/tasks" && pendingAlerts > 0 && (
                            <span
                              className={cn(
                                "ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                                active
                                  ? "bg-forest-950 text-lime-200"
                                  : "bg-amber-400 text-forest-950"
                              )}
                            >
                              {pendingAlerts}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </nav>

        {/* Natural realistic fresh green grass footer accent */}
        <div
          className={cn(
            "relative z-10 shrink-0 overflow-hidden border-t border-white/[0.06]",
            isRailCollapsed ? "pt-8 pb-3 px-2" : "pt-10 pb-3.5 px-3.5"
          )}
        >
          <img
            src="/images/sidebar-grass.jpg"
            alt=""
            aria-hidden="true"
            className="lf-grass-photo pointer-events-none select-none absolute inset-0 h-full w-full object-cover object-bottom"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, #041911 0%, rgba(4,25,17,0.88) 28%, rgba(4,25,17,0.42) 64%, rgba(4,22,14,0.48) 100%)",
            }}
          />

          <div className="relative z-10 space-y-2">
            {isRailCollapsed ? (
              <Tooltip.Root delayDuration={120}>
                <Tooltip.Trigger asChild>
                  <button
                    type="button"
                    onClick={() => setLanguage(language === "en" ? "te" : "en")}
                    aria-label={language === "en" ? "Switch to Telugu" : "Switch to English"}
                    className="mx-auto flex h-9 w-11 items-center justify-center rounded-full bg-[#03160f]/80 backdrop-blur-md border border-white/20 text-[11px] font-bold text-lime-200 hover:bg-[#03160f] transition-colors shadow-lg"
                  >
                    {language === "en" ? "EN" : "తె"}
                  </button>
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content
                    side="right"
                    sideOffset={12}
                    className="z-[100] rounded-lg border border-emerald-200/20 bg-[#052317] px-2.5 py-1.5 text-xs font-semibold text-white shadow-xl"
                  >
                    {language === "en" ? "Switch to తెలుగు" : "Switch to English"}
                  </Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>
            ) : (
              <div
                className="grid grid-cols-2 gap-1 rounded-full bg-[#03160f]/75 backdrop-blur-md border border-white/15 p-1 shadow-lg"
                role="group"
                aria-label="Language switch"
              >
                <button
                  type="button"
                  onClick={() => setLanguage("en")}
                  className={cn(
                    "rounded-full py-1.5 text-xs font-bold transition-all",
                    language === "en"
                      ? "bg-lime-200 text-forest-950 shadow-sm"
                      : "text-emerald-50/90 hover:bg-white/10"
                  )}
                  aria-pressed={language === "en"}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage("te")}
                  className={cn(
                    "rounded-full py-1.5 text-xs font-bold transition-all",
                    language === "te"
                      ? "bg-lime-200 text-forest-950 shadow-sm"
                      : "text-emerald-50/90 hover:bg-white/10"
                  )}
                  aria-pressed={language === "te"}
                >
                  తెలుగు
                </button>
              </div>
            )}

            {isPreview && !isRailCollapsed && (
              <Link
                href="/"
                className="flex items-center justify-center gap-1.5 rounded-xl bg-[#03160f]/70 backdrop-blur-md hover:bg-[#03160f]/85 border border-white/15 px-3 py-2 text-[11px] font-semibold text-emerald-50 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {isTe ? "ప్రస్తుత యాప్‌కు తిరిగి వెళ్లండి" : "Back to Production UI"}
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const isHomeRoute = isRouteActive(homeHref, basePrefix, pathname);

  return (
    <Tooltip.Provider delayDuration={150}>
      {!isPreview && <StartupIntro language={language} />}
      <div
        className={cn(
          isPreview ? "living-farm-preview" : "living-farm-shell",
          "flex min-h-screen w-full overflow-x-hidden"
        )}
        data-motion={motionRunning ? "running" : "paused"}
      >
        <LivingFarmBackdrop showBirds={isHomeRoute} />

        {/* Desktop persistent collapsible dark-green sidebar */}
        <aside
          data-collapsed={collapsed ? "true" : "false"}
          className={cn(
            "lf-sidebar hidden lg:flex lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-screen z-30 transition-[width] duration-200 ease-out",
            collapsed ? "lg:w-[72px]" : "lg:w-[252px]"
          )}
        >
          {renderSidebarContent(collapsed)}
        </aside>

        {/* Mobile slide-over drawer (always expanded labels — never icon-only rail on mobile) */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <button
              type="button"
              className="fixed inset-0 bg-forest-950/60 backdrop-blur-sm"
              onClick={() => setDrawerOpen(false)}
              aria-label="Dismiss menu backdrop"
            />
            <aside className="lf-sidebar relative w-[272px] max-w-[84vw] h-full z-10">
              {renderSidebarContent(false)}
            </aside>
          </div>
        )}

      {/* Main area */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Glassy top bar */}
        <header className="lf-topbar sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 px-3.5 sm:px-6 lg:px-7 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden rounded-xl border border-emerald-900/15 bg-white/80 p-2 text-forest-900"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {isPreview && (
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-emerald-900/90 px-3 py-1 text-[11px] font-bold text-lime-200 tracking-wide shadow-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-lime-300" />
                {isTe ? "డిజైన్ ప్రివ్యూ (స్టేజింగ్)" : "DESIGN PREVIEW · STAGING"}
              </span>
            )}

            {hydrated && farms.length > 0 ? (
              <Select value={selectedFarmId} onValueChange={selectFarm}>
                <SelectTrigger
                  className="h-9 w-[160px] sm:w-[215px] rounded-full bg-white/85 border-emerald-900/15 text-xs sm:text-sm font-semibold text-forest-950 shadow-sm"
                  aria-label="Select farm"
                >
                  <MapPin className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {farms.map((farm) => (
                    <SelectItem key={farm.id} value={farm.id}>
                      {farm.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <div className="h-9 w-36 rounded-full bg-white/60 animate-pulse" />
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* WCAG 2.2.2 Pause / Play control for ambient Living Farm animations */}
            <button
              type="button"
              onClick={() => setMotionRunning((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-900/15 bg-white/85 hover:bg-white px-3 py-1.5 text-xs font-semibold text-forest-900 shadow-sm transition-colors"
            >
              {motionRunning ? (
                <Pause className="h-3.5 w-3.5 text-emerald-700" />
              ) : (
                <Play className="h-3.5 w-3.5 text-emerald-700" />
              )}
              <span className="hidden sm:inline">
                {motionRunning
                  ? isTe
                    ? "యానిమేషన్ ఆపండి"
                    : "Pause motion"
                  : isTe
                  ? "యానిమేషన్ నడపండి"
                  : "Play motion"}
              </span>
            </button>

            <Link
              href={tasksHref}
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-emerald-900/15 bg-white/85 hover:bg-white text-forest-900 shadow-sm transition-colors"
              aria-label="Tasks and Alerts"
            >
              <Bell className="h-4 w-4" />
              {pendingAlerts > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold text-white">
                  {pendingAlerts}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="lf-content-stage flex-1 w-full max-w-[1320px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-5 pb-28 lg:pb-10">
          <div key={pathname} className="lf-page-enter">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile bottom bar */}
      <nav
        aria-label={isPreview ? "Mobile preview navigation" : "Mobile navigation"}
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/20 bg-[#052317]/95 backdrop-blur-lg shadow-[0_-8px_24px_rgba(4,24,16,0.35)]"
      >
        <div className="grid grid-cols-5 gap-0.5 px-1.5 py-1.5">
          {MOBILE_BOTTOM_ITEMS.map((item) => {
            const Icon = item.icon;
            const href = resolveHref(basePrefix, item.path);
            const active = isRouteActive(href, basePrefix, pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 px-1 transition-colors",
                  active ? "bg-lime-200/95 text-forest-950" : "text-emerald-100/80"
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-semibold leading-tight text-center truncate max-w-full">
                  {isTe ? item.labelTe : item.labelEn}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
    </Tooltip.Provider>
  );
}
