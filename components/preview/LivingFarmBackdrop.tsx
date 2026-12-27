"use client";

import React from "react";

import { FlyingBirds } from "@/components/shared/FlyingBirds";

/**
 * Lightweight, compositor-only Living Farm ambient background layer.
 * Uses 1 optimized local JPEG + soft atmospheric CSS motion:
 *   - Gentle warm sunlight shimmer
 *   - Softly drifting translucent clouds
 *   - Distant flying birds across the morning sky (Home page)
 *   - Subtle irrigation-water sheen across the lower valley
 *
 * Strictly zero video files, zero harsh SVG strokes, and honors
 * `prefers-reduced-motion` + user Pause control.
 */
interface LivingFarmBackdropProps {
  showBirds?: boolean;
}

export function LivingFarmBackdrop({ showBirds = false }: LivingFarmBackdropProps) {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Realistic sunlit agricultural landscape */}
      <img
        src="/images/preview/living-farm-bg.jpg"
        alt=""
        className="h-full w-full object-cover object-center scale-[1.01]"
      />

      {/* Airy translucent morning wash so glassmorphism text stays razor-sharp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(242,250,245,0.62) 0%, rgba(235,248,239,0.34) 38%, rgba(226,245,232,0.42) 72%, rgba(8,46,31,0.18) 100%)",
        }}
      />

      {/* Gentle warm sunlight rays from top-right */}
      <div
        className="lf-sun-rays absolute -top-24 -right-24 h-[520px] w-[520px] rounded-full opacity-50"
        style={{
          background:
            "radial-gradient(circle, rgba(254,249,195,0.68) 0%, rgba(254,240,138,0.24) 35%, rgba(255,255,255,0) 72%)",
        }}
      />

      {/* Drifting soft clouds */}
      <div className="lf-cloud-1 absolute top-[6%] left-0 h-20 w-72 rounded-full bg-white/45 blur-xl" />
      <div className="lf-cloud-2 absolute top-[12%] left-0 h-16 w-56 rounded-full bg-white/38 blur-xl" />
      <div className="lf-cloud-3 absolute top-[4%] left-0 h-24 w-96 rounded-full bg-white/30 blur-2xl" />

      {/* Natural distant birds gliding across the morning sky on the Home page */}
      {showBirds && <FlyingBirds variant="home" />}

      {/* Flowing irrigation-water shimmer ribbon near the lower horizon */}
      <div className="absolute bottom-[13%] inset-x-0 h-8 overflow-hidden opacity-55">
        <div
          className="lf-water-shimmer h-full w-[42%]"
          style={{
            background:
              "linear-gradient(90deg, rgba(186,230,253,0) 0%, rgba(186,230,253,0.48) 45%, rgba(255,255,255,0.6) 55%, rgba(186,230,253,0) 100%)",
          }}
        />
      </div>
    </div>
  );
}
