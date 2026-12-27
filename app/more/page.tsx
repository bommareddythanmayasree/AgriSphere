"use client";

import React from "react";
import Link from "next/link";
import {
  BarChart3,
  CheckSquare,
  Droplets,
  FlaskConical,
  Landmark,
  Package,
  Settings,
  SlidersHorizontal,
  Sprout,
  Store,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useFarmContext } from "@/hooks";
import { getCopy } from "@/lib/i18n";

export default function MorePage() {
  const { language } = useFarmContext();
  const copy = getCopy(language);
  const isTe = language === "te";

  const tools = [
    { href: "/simulate", icon: SlidersHorizontal, tone: "bg-forest-100 text-forest-900 border-forest-300", title: isTe ? "సిమ్యులేట్" : "Simulate Decisions", desc: isTe ? "నీరు, పంట, వాతావరణం అంచనాలు" : "Test irrigation, crop & weather what-ifs" },
    { href: "/soil", icon: FlaskConical, tone: "bg-earth-50 text-earth-800 border-earth-200", title: isTe ? "మట్టి ఆరోగ్యం" : "Soil Health", desc: isTe ? "మట్టి పరీక్ష కార్డ్ & SoilGrids" : "Lab tests & global SoilGrids lookup" },
    { href: "/irrigation", icon: Droplets, tone: "bg-sky-50 text-sky-800 border-sky-200", title: copy.more.items.irrigation.title, desc: copy.more.items.irrigation.desc },
    { href: "/tasks", icon: CheckSquare, tone: "bg-forest-50 text-forest-800 border-forest-200", title: isTe ? "పొలం పనులు" : "Tasks & Alerts", desc: isTe ? "రోజువారీ పనులు & రిమైండర్లు" : "Daily activities & reminders" },
    { href: "/post-harvest", icon: Package, tone: "bg-amber-50 text-amber-800 border-amber-200", title: isTe ? "కోత తర్వాత & నిల్వ" : "Storage & Post-Harvest", desc: isTe ? "సురక్షిత తేమ & నిల్వ పరీక్ష" : "Moisture targets & harvest lots" },
    { href: "/crop-intelligence", icon: Sprout, tone: "bg-forest-50 text-forest-800 border-forest-200", title: copy.more.items.crops.title, desc: copy.more.items.crops.desc },
    { href: "/yield-forecast", icon: TrendingUp, tone: "bg-amber-50 text-amber-800 border-amber-200", title: copy.more.items.yield.title, desc: copy.more.items.yield.desc },
    { href: "/finance", icon: Wallet, tone: "bg-sage-50 text-sage-800 border-sage-200", title: copy.more.items.finance.title, desc: copy.more.items.finance.desc },
    { href: "/marketplace", icon: Store, tone: "bg-earth-50 text-earth-800 border-earth-200", title: copy.more.items.marketplace.title, desc: copy.more.items.marketplace.desc },
    { href: "/market-intelligence", icon: BarChart3, tone: "bg-forest-50 text-forest-800 border-forest-200", title: copy.more.items.mandi.title, desc: copy.more.items.mandi.desc },
    { href: "/schemes", icon: Landmark, tone: "bg-amber-50 text-amber-900 border-amber-200", title: copy.more.items.schemes.title, desc: copy.more.items.schemes.desc },
    { href: "/settings", icon: Settings, tone: "bg-muted text-foreground border-border", title: copy.more.items.settings.title, desc: copy.more.items.settings.desc },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          {copy.more.title}
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground">{copy.more.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {tools.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link
              key={tool.href}
              href={tool.href}
              className="group rounded-2xl border border-border bg-card p-5 shadow-sm hover:border-forest-400 hover:shadow-md transition-all flex flex-col gap-3 min-h-[135px]"
            >
              <div className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${tool.tone}`}>
                <Icon className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground group-hover:text-forest-800">
                  {tool.title}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  {tool.desc}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
