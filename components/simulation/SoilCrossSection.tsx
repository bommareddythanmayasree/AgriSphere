"use client";

import React, { useId, useState } from "react";
import { CropSimProfile, resolveCropSimProfile } from "@/lib/simulation/cropProfiles";
import { DailyWaterState } from "@/lib/simulation/timeline";

interface SoilCrossSectionProps {
  day: DailyWaterState;
  isPaddy: boolean;
  cropName?: string;
  cropProfile?: CropSimProfile;
  label: string;
  soilLabel: string;
  language: "en" | "te";
}

function interpolateSoilColor(
  wetnessPct: number,
  baseRgb: [number, number, number],
  wetRgb: [number, number, number]
): string {
  const t = Math.max(0, Math.min(1, wetnessPct / 100));
  const r = Math.round(baseRgb[0] + (wetRgb[0] - baseRgb[0]) * t);
  const g = Math.round(baseRgb[1] + (wetRgb[1] - baseRgb[1]) * t);
  const b = Math.round(baseRgb[2] + (wetRgb[2] - baseRgb[2]) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

export function SoilCrossSection({
  day,
  cropName,
  cropProfile,
  label,
  soilLabel,
  language,
}: SoilCrossSectionProps) {
  const isTe = language === "te";
  const gradId = `wl-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [activeLayer, setActiveLayer] = useState<"surface" | "root" | "deep" | null>(null);

  const profile = cropProfile ?? resolveCropSimProfile(day.cropName || cropName);
  const effectiveIsPaddy = day.isPaddy;
  const rootEndY = Math.round(58 + (Math.min(100, profile.rootDepthCm) / 100) * 128);

  const surfaceColor = interpolateSoilColor(day.surfaceWetnessPct, [164, 128, 92], [72, 50, 34]);
  const rootColor = interpolateSoilColor(day.rootZonePct, [136, 100, 68], [52, 36, 24]);
  const deepColor = interpolateSoilColor(day.deepMoisturePct, [106, 79, 56], [38, 30, 26]);

  const waterPx = effectiveIsPaddy
    ? Math.round((Math.min(100, Math.max(0, day.standingWaterMm)) / 100) * 28)
    : 0;
  const showInfiltration = day.rainMm >= 2 || day.isIrrigating;
  const showPercolation = effectiveIsPaddy ? day.percolationMm > 0.5 : day.percolationMm > 1;
  const showEvap = day.et0Mm >= 4.0;
  const showDryCracks = !effectiveIsPaddy && day.surfaceWetnessPct < 38;

  // Place yellow depth badge safely on the LEFT side (opposite right-aligned % labels) so it NEVER collides!
  const depthBadgeY = Math.max(66, Math.min(170, rootEndY - 8));

  return (
    <div className="rounded-2xl border border-emerald-950/10 bg-[#faf9f5]/95 p-3.5 space-y-2.5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-900/80">
            {label}
          </div>
          <div className="text-[10.5px] text-forest-900/65">
            {soilLabel} · {isTe ? profile.rootLabelTe : profile.rootLabelEn}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-sm font-bold tabular-nums text-forest-950">
            {effectiveIsPaddy ? `${Math.round(day.standingWaterMm)} mm` : `~${day.rootZonePct}%`}
          </div>
          <div className="text-[10px] font-medium text-forest-900/60">
            {effectiveIsPaddy
              ? isTe ? "నిలిచిన నీరు" : "field water"
              : `${day.availableWaterCapacityMm} mm AWC`}
          </div>
        </div>
      </div>

      {/* Scientific Soil Profile SVG (Unified 0-100 cm vertical depth scale) */}
      <div className="relative overflow-hidden rounded-xl border border-stone-300/80 bg-gradient-to-b from-sky-50 to-emerald-50/40">
        <svg
          viewBox="0 0 360 190"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-[182px] block select-none"
          role="img"
          aria-label={`Soil cross section for ${label}`}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(56, 189, 248, 0.52)" />
              <stop offset="100%" stopColor="rgba(14, 116, 144, 0.72)" />
            </linearGradient>
          </defs>

          {showEvap && (
            <g className="sim-animate-et">
              <path d="M105 36 Q101 24 107 14" stroke="#64748b" strokeWidth="1.2" fill="none" opacity="0.45" strokeLinecap="round" />
              <path d="M255 35 Q251 23 257 13" stroke="#64748b" strokeWidth="1.2" fill="none" opacity="0.45" strokeLinecap="round" />
            </g>
          )}

          {/* Anatomically distinct crop-specific surface shoots */}
          <g stroke="#1b5e36" fill="none" strokeLinecap="round">
            {profile.cropKey === "paddy" && (
              <g strokeWidth="1.7">
                {[82, 134, 180, 226, 278].map((x) => (
                  <g key={x}>
                    <path d={`M${x} 58 Q${x - 7} 40 ${x - 12} 28`} />
                    <path d={`M${x} 58 Q${x - 2} 36 ${x - 3} 22`} />
                    <path d={`M${x} 58 Q${x + 6} 38 ${x + 11} 26`} />
                  </g>
                ))}
              </g>
            )}
            {profile.cropKey === "groundnut" && (
              <g strokeWidth="1.8">
                {[96, 180, 264].map((x) => (
                  <g key={x}>
                    <path d={`M${x} 58 Q${x - 14} 46 ${x - 24} 44`} />
                    <path d={`M${x} 58 Q${x - 6} 44 ${x - 10} 38`} />
                    <path d={`M${x} 58 Q${x + 6} 44 ${x + 10} 38`} />
                    <path d={`M${x} 58 Q${x + 14} 46 ${x + 24} 44`} />
                    <circle cx={x - 16} cy={43} r="3.4" fill="#2e7d47" stroke="none" />
                    <circle cx={x - 7} cy={38} r="3.2" fill="#3a9455" stroke="none" />
                    <circle cx={x + 7} cy={38} r="3.2" fill="#3a9455" stroke="none" />
                    <circle cx={x + 16} cy={43} r="3.4" fill="#2e7d47" stroke="none" />
                  </g>
                ))}
              </g>
            )}
            {profile.cropKey === "cotton" && (
              <g strokeWidth="2.1">
                {[104, 256].map((x) => (
                  <g key={x}>
                    <path d={`M${x} 58 L${x} 31 M${x} 46 L${x - 16} 38 M${x} 42 L${x + 16} 35 M${x} 35 L${x - 10} 25 M${x} 34 L${x + 10} 24`} />
                    <circle cx={x - 15} cy={37} r="3.2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.6" />
                    <circle cx={x + 15} cy={34} r="3.2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.6" />
                    <circle cx={x} cy={28} r="3.0" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.6" />
                  </g>
                ))}
              </g>
            )}
            {profile.cropKey === "maize" && (
              <g strokeWidth="2.8">
                {[104, 180, 256].map((x) => (
                  <g key={x}>
                    <path d={`M${x} 58 L${x} 16`} />
                    <path strokeWidth="1.9" d={`M${x} 44 Q${x - 18} 37 ${x - 24} 42 M${x} 36 Q${x + 18} 28 ${x + 24} 34 M${x} 26 Q${x - 14} 20 ${x - 19} 25`} />
                    <path strokeWidth="1.2" stroke="#ca8a04" d={`M${x} 16 L${x - 4} 9 M${x} 16 L${x} 7 M${x} 16 L${x + 4} 9`} />
                  </g>
                ))}
              </g>
            )}
            {profile.cropKey === "wheat" && (
              <g strokeWidth="1.5">
                {[78, 108, 138, 168, 198, 228, 258, 286].map((x) => (
                  <g key={x}>
                    <path d={`M${x} 58 Q${x + 2} 38 ${x} 24`} />
                    <ellipse cx={x} cy={21} rx="2.1" ry="5" fill="#84a94d" stroke="#5f7f30" strokeWidth="0.6" />
                  </g>
                ))}
              </g>
            )}
            {profile.cropKey === "onion" && (
              <g strokeWidth="1.8" stroke="#2d7a5e">
                {[100, 180, 260].map((x) => (
                  <g key={x}>
                    <path d={`M${x} 58 Q${x - 7} 40 ${x - 11} 24`} />
                    <path d={`M${x} 58 L${x} 19`} />
                    <path d={`M${x} 58 Q${x + 7} 40 ${x + 11} 24`} />
                  </g>
                ))}
              </g>
            )}
            {profile.cropKey === "soybean" && (
              <g strokeWidth="1.8">
                {[104, 180, 256].map((x) => (
                  <g key={x}>
                    <path d={`M${x} 58 L${x} 34 M${x} 46 L${x - 12} 39 M${x} 44 L${x + 12} 37`} />
                    <circle cx={x - 12} cy={38} r="4.2" fill="#2e7d47" stroke="none" />
                    <circle cx={x + 12} cy={36} r="4.2" fill="#2e7d47" stroke="none" />
                    <circle cx={x} cy={32} r="4.2" fill="#3a9455" stroke="none" />
                  </g>
                ))}
              </g>
            )}
          </g>

          {/* Paddy standing-water depth band with centered frosted pill */}
          {effectiveIsPaddy && waterPx > 0 && (
            <g>
              <rect
                x="0"
                y={58 - waterPx}
                width="360"
                height={waterPx}
                fill={`url(#${gradId})`}
                style={{ transition: "y 600ms ease, height 600ms ease" }}
              />
              <line
                x1="0"
                y1={58 - waterPx}
                x2="360"
                y2={58 - waterPx}
                stroke="rgba(224,242,254,0.9)"
                strokeWidth="1.4"
                style={{ transition: "y1 600ms ease, y2 600ms ease" }}
              />
              <rect
                x="132"
                y="5"
                width="96"
                height="16"
                rx="8"
                fill="rgba(255,255,255,0.92)"
                stroke="rgba(14,116,144,0.3)"
                strokeWidth="0.9"
              />
              <text x="180" y="16" textAnchor="middle" fontSize="9" fontWeight="700" fill="#075985">
                {Math.round(day.standingWaterMm)} mm water
              </text>
            </g>
          )}

          {/* Layer 1: Surface Horizon (0-15 cm) */}
          <g className="cursor-pointer" onClick={() => setActiveLayer(activeLayer === "surface" ? null : "surface")}>
            <rect x="0" y="58" width="360" height="24" fill={surfaceColor} style={{ transition: "fill 650ms ease" }} />
            {showDryCracks && (
              <g stroke="rgba(42,26,16,0.55)" strokeWidth="1" fill="none">
                <path d="M46 58 L50 68 L45 76" />
                <path d="M142 58 L138 70 L144 78" />
                <path d="M238 58 L242 67 L236 75" />
                <path d="M312 58 L308 69" />
              </g>
            )}
            <line x1="0" y1="82" x2="360" y2="82" stroke="rgba(255,255,255,0.22)" strokeWidth="1" strokeDasharray="4 3" />
            <text x="350" y="73" textAnchor="end" fontSize="9" fontWeight="700" fill="#bae6fd">
              0–15 cm · ~{day.surfaceWetnessPct}%
            </text>
          </g>

          {/* Layer 2: Active Root Zone (15-60 cm) */}
          <g className="cursor-pointer" onClick={() => setActiveLayer(activeLayer === "root" ? null : "root")}>
            <rect x="0" y="82" width="360" height="58" fill={rootColor} style={{ transition: "fill 650ms ease" }} />
            <rect
              x="0"
              y={140 - Math.round((day.rootZonePct / 100) * 58)}
              width="360"
              height={Math.round((day.rootZonePct / 100) * 58)}
              fill="rgba(56, 189, 248, 0.16)"
              style={{ transition: "y 650ms ease, height 650ms ease" }}
            />
            <line x1="0" y1="140" x2="360" y2="140" stroke="rgba(255,255,255,0.22)" strokeWidth="1" strokeDasharray="4 3" />
            <text x="350" y="99" textAnchor="end" fontSize="9.5" fontWeight="700" fill="#7dd3fc">
              15–60 cm · ~{day.rootZonePct}%
            </text>
          </g>

          {/* Layer 3: Deep Subsoil (60-100 cm) */}
          <g className="cursor-pointer" onClick={() => setActiveLayer(activeLayer === "deep" ? null : "deep")}>
            <rect x="0" y="140" width="360" height="50" fill={deepColor} style={{ transition: "fill 650ms ease" }} />
            <text x="350" y="176" textAnchor="end" fontSize="9" fontWeight="700" fill="#bae6fd">
              60–100 cm · ~{day.deepMoisturePct}%
            </text>
          </g>

          {/* Anatomically distinct crop-specific below-ground structures */}
          <g stroke="rgba(241, 232, 206, 0.72)" strokeWidth="1.15" fill="none" strokeLinecap="round">
            {profile.cropKey === "cotton" &&
              [104, 256].map((x) => (
                <path
                  key={x}
                  d={`M${x} 58 L${x} ${rootEndY} M${x} 74 Q${x - 20} 86 ${x - 28} 98 M${x} 84 Q${x + 22} 96 ${x + 30} 110 M${x} 108 Q${x - 18} 122 ${x - 26} 138 M${x} 120 Q${x + 18} 134 ${x + 26} 152`}
                />
              ))}
            {profile.cropKey === "maize" &&
              [104, 180, 256].map((x) => (
                <path
                  key={x}
                  d={`M${x} 58 Q${x - 18} 98 ${x - 26} ${rootEndY - 8} M${x} 58 Q${x + 18} 98 ${x + 26} ${rootEndY - 10} M${x} 58 L${x} ${rootEndY} M${x} 66 Q${x - 10} 102 ${x - 14} 132 M${x} 66 Q${x + 10} 102 ${x + 14} 132`}
                />
              ))}
            {profile.cropKey === "onion" &&
              [100, 180, 260].map((x) => (
                <g key={x}>
                  <ellipse cx={x} cy={65} rx="8" ry="6" fill="rgba(245, 224, 205, 0.72)" stroke="#c7a589" strokeWidth="0.9" />
                  <path d={`M${x - 5} 70 L${x - 9} ${rootEndY} M${x} 71 L${x} ${rootEndY} M${x + 5} 70 L${x + 9} ${rootEndY}`} />
                </g>
              ))}
            {profile.cropKey === "groundnut" &&
              [96, 180, 264].map((x) => (
                <g key={x}>
                  {/* Pegs descending into top 0–10 cm forming underground peanut pods! */}
                  <path stroke="#b6d18a" strokeWidth="1" d={`M${x - 12} 50 L${x - 14} 68 M${x + 12} 50 L${x + 14} 67`} />
                  <ellipse cx={x - 14} cy={70} rx="5.5" ry="3" fill="#d9b37a" stroke="#9e743f" strokeWidth="0.8" />
                  <ellipse cx={x + 14} cy={69} rx="5.5" ry="3" fill="#d9b37a" stroke="#9e743f" strokeWidth="0.8" />
                  <path d={`M${x} 58 L${x} ${rootEndY} M${x} 72 Q${x - 14} 84 ${x - 18} ${rootEndY - 8} M${x} 74 Q${x + 14} 86 ${x + 18} ${rootEndY - 8}`} />
                </g>
              ))}
            {profile.cropKey === "soybean" &&
              [104, 180, 256].map((x) => (
                <g key={x}>
                  <path d={`M${x} 58 L${x} ${rootEndY} M${x} 76 Q${x - 16} 90 ${x - 22} ${rootEndY - 12} M${x} 80 Q${x + 16} 94 ${x + 22} ${rootEndY - 12}`} />
                  {/* Subtle rhizobium root nodules */}
                  <circle cx={x - 9} cy={83} r="2" fill="#f3d5a5" stroke="none" />
                  <circle cx={x + 10} cy={88} r="2" fill="#f3d5a5" stroke="none" />
                  <circle cx={x - 3} cy={98} r="1.8" fill="#f3d5a5" stroke="none" />
                </g>
              ))}
            {profile.cropKey === "wheat" &&
              [78, 138, 198, 258].map((x) => (
                <path
                  key={x}
                  d={`M${x} 58 Q${x - 10} 88 ${x - 14} ${rootEndY} M${x} 58 L${x} ${rootEndY} M${x} 58 Q${x + 10} 88 ${x + 14} ${rootEndY}`}
                />
              ))}
            {profile.cropKey === "paddy" &&
              [82, 134, 180, 226, 278].map((x) => (
                <path
                  key={x}
                  d={`M${x} 58 Q${x - 10} 72 ${x - 12} ${rootEndY} M${x} 58 L${x} ${rootEndY} M${x} 58 Q${x + 10} 72 ${x + 12} ${rootEndY}`}
                />
              ))}
          </g>

          {/* Horizontal dashed effective root-depth line + LEFT-side crisp pill (ZERO label collision!) */}
          <line x1="0" y1={rootEndY} x2="360" y2={rootEndY} stroke="rgba(254, 240, 138, 0.72)" strokeWidth="1.2" strokeDasharray="4 3" />
          <rect x="8" y={depthBadgeY} width="66" height="15" rx="7.5" fill="rgba(20, 44, 32, 0.85)" stroke="rgba(254, 240, 138, 0.55)" strokeWidth="0.8" />
          <text x="41" y={depthBadgeY + 10.5} textAnchor="middle" fontSize="8" fontWeight="700" fill="#fef08a">
            Root ~{profile.rootDepthCm} cm
          </text>

          {showInfiltration && (
            <g className="sim-animate-perc" fill="#7dd3fc">
              <circle cx="116" cy="64" r="2.2" />
              <circle cx="180" cy="68" r="2.2" />
              <circle cx="240" cy="65" r="2.2" />
            </g>
          )}
          {showPercolation && (
            <g className="sim-animate-perc" stroke="#38bdf8" strokeWidth="1.4" opacity="0.7" strokeLinecap="round">
              <line x1="142" y1="138" x2="142" y2="152" />
              <line x1="226" y1="138" x2="226" y2="152" />
            </g>
          )}
        </svg>
      </div>

      {/* Consistent scientific moisture legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[9.5px] font-semibold text-forest-900/70">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#a4805c]" /> Dry &lt;30%
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#73553a]" /> Watch
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#3f3128]" /> Moist
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#38bdf8]/65" /> Wet/Sat
          </span>
        </div>
        <span className="tabular-nums">Stress &lt;{day.stressThresholdPct}%</span>
      </div>

      {activeLayer ? (
        <div className="rounded-xl bg-emerald-50/90 border border-emerald-200/70 px-3 py-2 text-[11px] text-forest-950 flex items-center justify-between gap-2">
          <span>
            {activeLayer === "surface" &&
              (effectiveIsPaddy
                ? `Surface: ${Math.round(day.standingWaterMm)} mm standing water above soil.`
                : `0–15 cm modeled wetness: ~${day.surfaceWetnessPct}%. ${profile.belowGroundNoteEn ?? ""}`)}
            {activeLayer === "root" &&
              `${profile.rootLabelEn}: ~${day.rootZonePct}% of ${day.availableWaterCapacityMm} mm capacity. ETc ${day.etcMm} mm/d.`}
            {activeLayer === "deep" &&
              `Subsoil percolation: ${day.percolationMm} mm/day${effectiveIsPaddy ? ` · Seepage: ${day.seepageMm} mm/day` : ""}.`}
          </span>
          <button
            type="button"
            className="text-[10px] font-bold text-emerald-800 underline shrink-0"
            onClick={() => setActiveLayer(null)}
          >
            {isTe ? "మూయి" : "Hide"}
          </button>
        </div>
      ) : (
        profile.belowGroundNoteEn && (
          <div className="text-[10px] text-forest-900/60 leading-snug">
            {profile.belowGroundNoteEn}
          </div>
        )
      )}
    </div>
  );
}
