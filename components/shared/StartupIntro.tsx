"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { FlyingBirds } from "@/components/shared/FlyingBirds";
import { AppLanguage } from "@/types";

/**
 * In-memory module-level guard:
 * - Resets to `false` on every fresh document load or browser reload (F5 / Ctrl+R / Reload button)
 *   so the cinematic intro replays on reload.
 * - Stays `true` across all internal client-side route transitions AND React Strict Mode remounts
 *   so it NEVER replays when navigating between Home, Simulator, Crop Health, etc.
 */
let introCompletedThisLoad = false;

const INTRO_HOLD_MS = 2850; // Total ~3.4s including 550ms smooth exit fade
const EXIT_DURATION_MS = 520;
const SKIP_EXIT_MS = 200;

interface StartupIntroProps {
  language?: AppLanguage;
}

export function StartupIntro({ language = "en" }: StartupIntroProps) {
  const [visible, setVisible] = useState<boolean>(() => !introCompletedThisLoad);
  const [exiting, setExiting] = useState(false);

  const isTe = language === "te";

  useEffect(() => {
    if (introCompletedThisLoad) {
      setVisible(false);
      return;
    }

    // Respect prefers-reduced-motion: skip immediately without delaying access
    if (
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      introCompletedThisLoad = true;
      setVisible(false);
      return;
    }

    // Prevent duplicate playback during React Strict Mode double-mount
    let finished = false;
    const exitTimer = window.setTimeout(() => {
      if (finished) return;
      setExiting(true);
    }, INTRO_HOLD_MS);

    const doneTimer = window.setTimeout(() => {
      if (finished) return;
      finished = true;
      introCompletedThisLoad = true;
      setVisible(false);
    }, INTRO_HOLD_MS + EXIT_DURATION_MS);

    return () => {
      finished = true;
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  function handleSkip() {
    if (exiting || !visible) return;
    introCompletedThisLoad = true;
    setExiting(true);
    window.setTimeout(() => {
      setVisible(false);
    }, SKIP_EXIT_MS);
  }

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="AgriSphere startup intro"
      className="fixed inset-0 z-[200] overflow-hidden select-none bg-[#041f14]"
      style={{
        opacity: exiting ? 0 : 1,
        transform: exiting ? "scale(1.03)" : "scale(1)",
        transition: `opacity ${exiting ? EXIT_DURATION_MS : 250}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${EXIT_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
        pointerEvents: exiting ? "none" : "auto",
      }}
    >
      {/* Full-screen realistic aerial agricultural landscape with gentle zoom */}
      <img
        src="/images/hero-farm.jpg"
        alt=""
        aria-hidden="true"
        className="intro-bg-zoom absolute inset-0 h-full w-full object-cover object-center"
      />

      {/* Atmospheric morning depth vignette (natural deep emerald shadows + sunlit haze) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[1]"
        style={{
          background:
            "radial-gradient(circle at 68% 24%, rgba(254,249,195,0.28) 0%, rgba(254,240,138,0.08) 32%, transparent 62%), linear-gradient(180deg, rgba(4,28,18,0.44) 0%, rgba(6,38,24,0.36) 42%, rgba(4,24,15,0.72) 100%)",
        }}
      />

      {/* Cinematic flock of distant birds gliding behind logo & tagline */}
      <FlyingBirds variant="intro" className="z-[2]" />

      {/* Elegant Skip Intro button — always immediately clickable from frame 0 */}
      <button
        type="button"
        onClick={handleSkip}
        className="absolute top-5 right-5 sm:top-7 sm:right-7 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-black/30 hover:bg-white/20 active:scale-95 backdrop-blur-md px-4 py-2 text-xs sm:text-sm font-semibold text-white/95 shadow-lg transition-all"
      >
        {isTe ? "దాటవేయి" : "Skip Intro"}
        <X className="h-3.5 w-3.5 opacity-85" />
      </button>

      {/* Centered Brand Reveal: Growing Leaf Mark + AgriSphere Wordmark + Tagline */}
      <div className="relative z-10 flex h-full w-full flex-col items-center justify-center px-6 text-center">
        {/* Compact squircle logo echoing the real AgriSphere sidebar mark */}
        <div className="intro-logo-pop flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-[26px] bg-gradient-to-br from-lime-200 via-emerald-400 to-emerald-700 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.65)]">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-11 w-11 sm:h-13 sm:w-13 text-[#052518]"
            aria-hidden="true"
          >
            {/* Central growing stem */}
            <path
              d="M12 20V11"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              className="intro-stem-draw"
            />
            {/* Left leaf gently unfurling */}
            <path
              d="M12 13C12 9.5 9 7 5 7C5 10.5 7.5 13 12 13Z"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="intro-leaf-left"
            />
            {/* Right leaf gently unfurling */}
            <path
              d="M12 11C12 7.5 15 5 19 5C19 8.5 16.5 11 12 11Z"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="intro-leaf-right"
            />
          </svg>
        </div>

        {/* AgriSphere wordmark */}
        <h1 className="intro-wordmark mt-6 text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.45)]">
          AgriSphere
        </h1>

        {/* Subtle divider accent */}
        <div className="intro-rule mt-3.5 h-[2px] w-16 rounded-full bg-gradient-to-r from-transparent via-lime-200/85 to-transparent" />

        {/* Tagline */}
        <p className="intro-tagline mt-3.5 text-base sm:text-lg md:text-xl font-medium tracking-wide text-emerald-50/95 drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
          {isTe
            ? "తెలివైన వ్యవసాయం. మెరుగైన నిర్ణయాలు."
            : "Smarter farming. Better decisions."}
        </p>
      </div>
    </div>
  );
}
