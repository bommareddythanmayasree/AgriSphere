# AgriSphere — Product & Architecture Decisions

## 1. Visual-First Farmer Experience Over Analytics Dashboards
Ordinary farmers — including users with limited literacy or low-end Android phones — should immediately answer **"What is happening to my farm today?"** without interpreting dense charts or spreadsheets.
- **Decision**: Prioritize a 6-item navigation rail/bottom bar (`Home`, `My Farm`, `Crop Health`, `Weather`, `Advice`, `More`), large touch targets (≥44–58 px), crop illustrations, animated weather graphics, and one-tap **Listen** audio read-aloud (`speechSynthesis`) across cards and alerts.
- **Trade-off**: Deeper operational tools (Soil Health, Tasks, Post-Harvest Storage, Finance, Schemes, Marketplace, Mandi Prices) live cleanly behind `More` so the primary surface stays calm and legible.

## 2. Strict Farm Geometry Honesty
- **Decision**: Removed the decorative 3D digital twin (`FarmDigitalTwin.tsx`) and eliminated automatic/artificial plot subdivisions. Every farm displays its actual unified boundary supplied or drawn by the farmer. Sub-fields (`fields[]`) are created strictly through an explicit farmer action. Adding a new farm starts with `boundary: []` and prompts the farmer to draw the real boundary on the 2D MapLibre map.

## 3. Free, Keyless Live External APIs With Graceful Fallbacks
- **Decision**: Rather than leaving the entire product static or requiring paid API keys to run, server-side Next.js API routes integrate **Open-Meteo** (global weather + ET₀), **ISRIC SoilGrids v2.0** (global 250 m topsoil baseline), and **NASA POWER** (global agroclimatology). Every route enforces a timeout, attaches explicit `ProvenanceMeta` (`verified_external` vs `sample` vs `farmer_entered`), and degrades cleanly when offline.

## 4. Transparent Multi-Agent Orchestration Over Fake AI Claims
- **Decision**: Implemented a deterministic, tool-backed multi-agent orchestrator (`lib/agents/orchestrator.ts`) invoked by `POST /api/assistant`. Each response lists which specialist agents ran (Farm Context, Weather, Irrigation FAO-56, Soil, Crop Health, Finance, Market & Scheme) and clearly separates evidence from uncertainty. No paid LLM key is required; optional external LLM forwarding can be layered cleanly in deployment.

## 5. Honest Safety-First Crop Health & Yield Workflows
- **Decision**: No unvalidated disease classifiers or invented accuracy percentages are ever displayed. Image uploads pass through `POST /api/crop-health/analyze`, which connects to `PLANT_DISEASE_MODEL_URL` if configured and otherwise returns safe non-diagnostic triage guidance recommending extension officer review. Yield estimates communicate ranges and uncertainty clearly.

## 6. Bilingual Accessibility (Telugu & English) & Global Readiness
- **Decision**: Full English and simple, farmer-friendly Telugu (`తెలుగు`) copy across navigation, conditions, advice, crop names, lifecycles, and voice controls, plus global region configs (`lib/regions.ts`) supporting India, Kenya, United States, Brazil, and Other Region with configurable currencies and area units (`acres` / `hectares`).
