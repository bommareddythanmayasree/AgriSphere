"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { LivingFarmShell } from "@/components/preview/LivingFarmShell";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Keep the preserved /preview staging environment rendering its own preview shell
  // (with staging badge and /preview/* links) without double-wrapping.
  if (pathname?.startsWith("/preview")) {
    return <>{children}</>;
  }

  return <LivingFarmShell mode="app">{children}</LivingFarmShell>;
}
