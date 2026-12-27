"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface BirdSpec {
  id: string;
  /** CSS top position within the sky container */
  top: string;
  /** Width in px (height scales automatically with 64×28 viewBox) */
  size: number;
  /** Opacity multiplier for natural atmospheric depth */
  opacity: number;
  /** CSS animation class controlling flight path */
  flightClass: string;
  /** Explicit inline duration/delay for varied spacing and speeds */
  duration: string;
  delay: string;
  /** Wing-flap duration and offset so birds never flap in robotic unison */
  flapDuration: string;
  flapDelay: string;
  /** Optional subtle color override for sky contrast */
  color: string;
  /** Optional horizontal flip inside path if moving right-to-left */
  className?: string;
}

/**
 * Startup Intro flock:
 * Cohesive, cinematic flock of 7 distant birds crossing the golden morning sky
 * left-to-right within the ~3.4s intro window. Varied heights, scales, speeds,
 * and flap rhythms create a natural aerial landscape feel strictly behind the
 * AgriSphere logo and tagline.
 */
const INTRO_BIRDS: BirdSpec[] = [
  // Lead echelon (upper-mid sky, already entering left-center at frame 0)
  {
    id: "intro-lead",
    top: "19%",
    size: 28,
    opacity: 0.72,
    flightClass: "bird-flight-intro-ltr",
    duration: "5.2s",
    delay: "-1.1s",
    flapDuration: "0.92s",
    flapDelay: "0s",
    color: "#1a3324",
  },
  {
    id: "intro-w1",
    top: "16%",
    size: 22,
    opacity: 0.62,
    flightClass: "bird-flight-intro-ltr",
    duration: "5.5s",
    delay: "-0.85s",
    flapDuration: "1.04s",
    flapDelay: "-0.32s",
    color: "#1e3a29",
  },
  {
    id: "intro-w2",
    top: "22.5%",
    size: 24,
    opacity: 0.65,
    flightClass: "bird-flight-intro-ltr",
    duration: "5.0s",
    delay: "-0.65s",
    flapDuration: "0.86s",
    flapDelay: "-0.55s",
    color: "#1c3626",
  },
  {
    id: "intro-w3",
    top: "14%",
    size: 18,
    opacity: 0.5,
    flightClass: "bird-flight-intro-ltr",
    duration: "5.9s",
    delay: "-0.45s",
    flapDuration: "1.12s",
    flapDelay: "-0.18s",
    color: "#264332",
  },
  {
    id: "intro-w4",
    top: "25%",
    size: 19,
    opacity: 0.52,
    flightClass: "bird-flight-intro-ltr",
    duration: "5.3s",
    delay: "-0.2s",
    flapDuration: "0.96s",
    flapDelay: "-0.71s",
    color: "#24402f",
  },
  // Secondary higher distant pair drifting gently from right-to-left
  {
    id: "intro-rtl-1",
    top: "12%",
    size: 17,
    opacity: 0.44,
    flightClass: "bird-flight-intro-rtl",
    duration: "6.4s",
    delay: "-1.4s",
    flapDuration: "1.18s",
    flapDelay: "-0.4s",
    color: "#2b4a37",
  },
  {
    id: "intro-rtl-2",
    top: "15.5%",
    size: 15,
    opacity: 0.36,
    flightClass: "bird-flight-intro-rtl",
    duration: "6.8s",
    delay: "-1.0s",
    flapDuration: "1.24s",
    flapDelay: "-0.88s",
    color: "#2f4f3c",
  },
];

/**
 * Home Page ambient sky birds:
 * Three independent, desynchronized flight groups crossing the sky band
 * above the terraced valley so the exact same flock never repeats together.
 * Negative initial delays ensure natural birds are already visible right
 * after the startup intro completes or is skipped.
 */
const HOME_BIRDS: BirdSpec[] = [
  // Group A: Loose small flock drifting left→right (34–38s cycle)
  {
    id: "home-a1",
    top: "11%",
    size: 24,
    opacity: 0.52,
    flightClass: "bird-flight-home-ltr-high",
    duration: "36s",
    delay: "-9.5s",
    flapDuration: "1.15s",
    flapDelay: "0s",
    color: "#1b3d2b",
  },
  {
    id: "home-a2",
    top: "14.5%",
    size: 19,
    opacity: 0.44,
    flightClass: "bird-flight-home-ltr-high",
    duration: "38s",
    delay: "-8.2s",
    flapDuration: "1.28s",
    flapDelay: "-0.42s",
    color: "#234633",
  },
  {
    id: "home-a3",
    top: "9.5%",
    size: 16,
    opacity: 0.36,
    flightClass: "bird-flight-home-ltr-high",
    duration: "40s",
    delay: "-7.0s",
    flapDuration: "1.08s",
    flapDelay: "-0.78s",
    color: "#2a4e3a",
  },
  // Group B: Distant pair crossing right→left along the misty ridge (49–53s cycle)
  {
    id: "home-b1",
    top: "21%",
    size: 20,
    opacity: 0.46,
    flightClass: "bird-flight-home-rtl-mid",
    duration: "49s",
    delay: "-28s",
    flapDuration: "1.22s",
    flapDelay: "-0.25s",
    color: "#214230",
  },
  {
    id: "home-b2",
    top: "24%",
    size: 15,
    opacity: 0.34,
    flightClass: "bird-flight-home-rtl-mid",
    duration: "53s",
    delay: "-25.8s",
    flapDuration: "1.34s",
    flapDelay: "-0.65s",
    color: "#2c503c",
  },
  // Group C: Single high soaring bird drifting slowly left→right (64s cycle)
  {
    id: "home-c1",
    top: "17.5%",
    size: 21,
    opacity: 0.4,
    flightClass: "bird-flight-home-ltr-soar",
    duration: "64s",
    delay: "-16s",
    flapDuration: "1.48s",
    flapDelay: "-0.12s",
    color: "#244734",
  },
];

interface FlyingBirdsProps {
  variant: "intro" | "home";
  className?: string;
}

/**
 * Lightweight, compositor-only SVG flying bird silhouettes.
 * Shared across the Startup Intro and Home page background to create one
 * continuous living agricultural sky.
 *
 * - Strictly `pointer-events-none` and `aria-hidden="true"`.
 * - Respects `prefers-reduced-motion: reduce` (hidden via CSS).
 * - Respects the shell's ambient Pause toggle (`data-motion="paused"`).
 */
export function FlyingBirds({ variant, className }: FlyingBirdsProps) {
  const birds = variant === "intro" ? INTRO_BIRDS : HOME_BIRDS;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flying-birds-layer pointer-events-none absolute inset-0 overflow-hidden select-none",
        variant === "intro" ? "flying-birds-intro" : "flying-birds-home",
        className
      )}
    >
      {birds.map((bird) => (
        <div
          key={bird.id}
          className={cn("bird-flight absolute left-0", bird.flightClass)}
          style={{
            top: bird.top,
            width: `${bird.size}px`,
            color: bird.color,
            ["--bird-opacity" as string]: bird.opacity,
            animationDuration: bird.duration,
            animationDelay: bird.delay,
          }}
        >
          <svg
            viewBox="0 0 64 28"
            fill="none"
            className="block w-full h-auto overflow-visible"
            aria-hidden="true"
          >
            {/* Subtle tapered body silhouette */}
            <ellipse
              cx="32"
              cy="15.6"
              rx="3.1"
              ry="1.25"
              fill="currentColor"
              opacity="0.92"
            />
            {/* Left curved wing */}
            <g
              className="bird-wing-left"
              style={{
                animationDuration: bird.flapDuration,
                animationDelay: bird.flapDelay,
              }}
            >
              <path
                d="M30 15.2 C25 10.6, 17 7.8, 6.5 9.6 C4 10.1, 2.2 11.4, 1.5 12.2 C6.5 11.9, 13.5 12.5, 20.5 14.8 C24.5 16.1, 27.5 16.4, 30 15.8 Z"
                fill="currentColor"
              />
            </g>
            {/* Right curved wing */}
            <g
              className="bird-wing-right"
              style={{
                animationDuration: bird.flapDuration,
                animationDelay: bird.flapDelay,
              }}
            >
              <path
                d="M34 15.2 C39 10.6, 47 7.8, 57.5 9.6 C60 10.1, 61.8 11.4, 62.5 12.2 C57.5 11.9, 50.5 12.5, 43.5 14.8 C39.5 16.1, 36.5 16.4, 34 15.8 Z"
                fill="currentColor"
              />
            </g>
          </svg>
        </div>
      ))}
    </div>
  );
}
