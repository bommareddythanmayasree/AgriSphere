import React from "react";
import { LivingFarmShell } from "@/components/preview/LivingFarmShell";
import "./preview.css";

export const metadata = {
  title: "AgriSphere — Living Farm Design Preview",
  description: "Isolated staging preview of the Modern Agritech + Living Farm glassmorphism redesign.",
};

export default function PreviewLayout({ children }: { children: React.ReactNode }) {
  return <LivingFarmShell>{children}</LivingFarmShell>;
}
