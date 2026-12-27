# AgriSphere — Digital Farming Companion

A modern, visual-first agricultural decision-support platform designed for farmers across regions, languages, and connectivity levels — built with **Next.js 15 App Router**, **TypeScript**, **Tailwind CSS**, **Radix UI**, **MapLibre GL JS**, **keyless global scientific APIs**, and **English + Telugu (`తెలుగు`) voice-assisted UX**.

## Product Preview

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Home Dashboard</strong><br />
      <img src="docs/screenshots/home-dashboard.png" alt="AgriSphere Home Dashboard" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Crop Recommendation</strong><br />
      <img src="docs/screenshots/crop-recommendation.png" alt="AgriSphere Crop Recommendation" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>Crop Health</strong><br />
      <img src="docs/screenshots/crop-health.png" alt="AgriSphere Crop Health Screening" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>What-if Simulator</strong><br />
      <img src="docs/screenshots/what-if-simulator.png" alt="AgriSphere What-if Simulator" width="100%" />
    </td>
  </tr>
</table>

> All screenshots in this README were captured directly from the running AgriSphere application (`http://localhost:3002`). Sample/demo farm records (`Lakshmi Green Farm`, Pedavadlapudi, Guntur), modeled FAO-56 estimates, and indicative market rates are explicitly labeled inside the UI and are never presented as verified physical farm measurements.

## Core Principles
- **Farmer-first visual communication**: Answers *"What is happening to my farm today?"* using clear visual states, crop-specific scenes, animated morning weather & sky ambience, simple language, and audio read-aloud (`Listen` / `వినండి`).
- **Actual farm geometry only**: Never auto-splits land into artificial plots; no decorative 3D models. Farmers draw or edit their real outer boundary in 2D MapLibre GL JS; sub-fields are strictly optional.
- **Data provenance & honesty**: Every metric distinguishes `farmer_entered`, `verified_external` (Open-Meteo, ISRIC SoilGrids, NASA POWER), `sample`, and `demo_ai`. No fabricated ML accuracy or fake live feeds.
- **Connected ecosystem**: Farm profile, boundary, live weather, soil test, FAO-56 water balance, crop recommendations, visual simulation context, tasks, post-harvest storage limits, finance ledger, and the Gemini-powered assistant all share one unified state layer.

## Application Features

### Overview & Farm Management

#### Home Dashboard
A centralized control centre featuring time-aware farmer greetings, ambient sky birds over the sunlit valley background, the active farm hero card, live Open-Meteo weather, Crop Health watch status, audio-enabled Daily Farm Briefing, Soil Intelligence summary, irrigation preview, and reference yield trends.

![AgriSphere Home Dashboard](docs/screenshots/home-dashboard.png)

#### Farm Management
Manage registered farms, crop metadata, sowing dates, and growth stages in one synchronized workspace — with archive/restore support, `Add My Farm` onboarding, and safe deletion confirmations.

![AgriSphere Farm Management](docs/screenshots/farm-management.png)

#### Farm Map
Geospatial view of the exact same farm records powered by MapLibre GL JS and Esri World Imagery satellite tiles, supporting boundary drawing/editing, `Satellite` / `Roads` / `Grid` layer switching, crop growth journey tracking, and optional farmer-created field divisions. Demo sample coordinates are explicitly badged as `Demo Data · Sample Farm`.

![AgriSphere Farm Map](docs/screenshots/farm-map.png)

### Crop & Soil Intelligence

#### Crop Recommendation
Evaluates crop suitability using real local scikit-learn (`RandomForest`) inference from measured Soil Health Card NPK, pH, seasonal rainfall, and live Open-Meteo temperature/humidity. Includes a visual reference crop comparison grid and one-click handoff (`Simulate this crop`) into the What-if Simulator and Gemini AI assistant.

![AgriSphere Crop Recommendation](docs/screenshots/crop-recommendation.png)

#### Crop Health
Dynamic **28-crop disease screening** (`data/disease-model-registry.json`, `POST /api/crop-health/analyze`, `GET /api/crop-health/status`) covering 15 supported and 2 partially supported verified models plus 11 honest symptom-only crops (never routed to unrelated classifiers). Displays crop-specific model metadata, symptom checklists, and follow-up task scheduling.

![AgriSphere Crop Health](docs/screenshots/crop-health.png)

#### Soil Intelligence
Records lab / Soil Health Card reports locally and integrates one-click live **ISRIC SoilGrids v2.0** (`0–5 cm`) satellite baseline lookup (`pH`, `Clay %`, `Sand %`, `Silt %`, `Carbon`, `Nitrogen`) clearly tagged as `Verified External · Satellite Baseline`.

![AgriSphere Soil Intelligence](docs/screenshots/soil-intelligence.png)

### Farm Operations & Planning

#### Smart Irrigation Decisions
Connects live Open-Meteo `ET₀` with crop-specific FAO-56 `Kc` coefficients to answer *"When should I water again?"* with an actionable watering headline, starting water condition gauge, watering log form, and a **7-day visual irrigation calendar**. Soil moisture percentages are disclosed as modeled assumptions until physical sensors are installed.

![AgriSphere Smart Irrigation Decisions](docs/screenshots/smart-irrigation.png)

#### Yield & Harvest Intelligence
Combines yield forecasting, evidence-backed improvement opportunities, crop growth progression, post-harvest safe moisture/storage planning, and financial outcome tabs into one workflow. Reference production bands are clearly labeled `Reference Band · Not ML` rather than fabricated predictions.

![AgriSphere Yield & Harvest Intelligence](docs/screenshots/yield-harvest-intelligence.png)

#### What-if Simulator
An interactive agricultural scenario laboratory supporting **6 decision scenarios** (Irrigation, Crop Switch, Nutrients, Weather Risk, Sowing Date, Profit & Loss). Adjust timing, water reduction, frequency, rainfall, and starting soil moisture while keeping the original Baseline strictly immutable and clearly marked `Simulated · Never alters real farm`.

![AgriSphere What-if Simulator](docs/screenshots/what-if-simulator.png)

#### Crop Comparison in the Simulator
Side-by-side and draggable Split Slider visual comparison across distinct crop profiles (e.g., **Cotton** upland root-zone model vs **Rice (Paddy)** standing-water balance model). Displays crop-specific field imagery, water-flow overlays, synchronized `Today → Day 7` timeline scrubbing, anatomical **soil moisture cross-sections** with distinct root depths (`~95 cm` cotton taproot vs `~35 cm` rice fibrous mat), moisture color legends, and calculated resource deltas.

![AgriSphere Crop Comparison in the Simulator](docs/screenshots/crop-comparison.png)

#### Farm Tasks & Alerts
Operational hub that converts active weather, irrigation, crop-health, and soil alerts into duplicate-protected, prioritized task suggestions (`Accept as Task`), paired with a filterable farm checklist (`All`, `Pending`, `Overdue`, `Completed`) and audio read-aloud.

![AgriSphere Farm Tasks & Alerts](docs/screenshots/farm-tasks-alerts.png)

### Markets & AI Assistance

#### Markets & Selling
Unifies market price overview, MSP reference comparison, an editable harvest-to-market transport deduction (`Est. Net`), and the agricultural inputs/produce Marketplace tab. Sample mandi rates are explicitly flagged `Indicative / Sample` with a reminder to verify official e-NAM prices before selling.

![AgriSphere Markets & Selling](docs/screenshots/markets-selling.png)

#### AI Farm Assistant
Server-side **Google Gemini** advisory chat (`POST /api/assistant`) grounded in AgriSphere's farm context, weather, FAO-56 water balance, soil records, tasks, and attached Crop Recommendation / What-if Simulation summaries — supporting English and Telugu voice input (`Ask by Voice`) and safe deterministic fallback when offline or rate-limited.

![AgriSphere AI Farm Assistant](docs/screenshots/ai-farm-assistant.png)

## Key Routes
| Route | Purpose |
| :--- | :--- |
| `/` | Home Dashboard (farm hero, live weather, greeting, flying-bird sky backdrop, briefing, soil summary, yield trends) |
| `/farms` | Unified Farm Management & interactive 2D Satellite Farm Map |
| `/crop-intelligence` | ML Crop Recommendation (Top-3) & reference crop guide with Simulator handoff |
| `/crop-health` | 28-crop dynamic leaf disease screening & symptom guidance |
| `/soil` | Soil Health Card recorder + live global **ISRIC SoilGrids v2.0** lookup |
| `/irrigation` | FAO-56 irrigation decision engine, watering log & 7-day calendar |
| `/weather` | Live Open-Meteo 7-day forecast + NASA POWER 14-day agro-climate |
| `/yield-forecast` | Yield & Harvest Intelligence (forecast band, improvement opportunities, crop progress, storage & financials) |
| `/simulate` | Visual 6-scenario What-if Simulator with crop-aware imagery & soil cross-sections |
| `/tasks` | Smart alert-derived Farm Tasks & Alerts hub |
| `/finance` | Simple Money In / Money Out / Balance ledger persisted locally |
| `/market-intelligence` | Markets & Selling (indicative mandi comparison, net realization & Marketplace tab) |
| `/schemes` | Government scheme discovery with official `.gov.in` links & audio summaries |
| `/assistant` | Multi-agent Gemini AI assistant with recommendation/simulation context & voice UX |
| `/settings` | Telugu/English toggle, acres/hectares, backup & reset |

*(Legacy routes `/post-harvest`, `/marketplace`, `/more`, and `/preview/*` remain available.)*

## Tech Stack
- **Frontend & API Routes**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Radix UI
- **Geospatial**: MapLibre GL JS (actual polygon drawing/editing + Esri World Imagery + offline grid fallback)
- **Live Scientific Integrations**: Open-Meteo, ISRIC SoilGrids v2.0, NASA POWER (all free & keyless)
- **AI & ML Workers**: Google Gemini (`@google/genai`, server-side), Python 3.12 (`ml/predict_crop.py` scikit-learn crop recommender, `ml/disease_worker.py` persistent ViT/ConvNeXt leaf classifier cached in `ml/hf_cache`, `ml/yield_baseline.py`)
- **Voice & i18n**: Web Speech API (`speechSynthesis` + `SpeechRecognition`), English & Telugu (`తెలుగు`)

## Getting Started
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

## Verification Commands
```bash
npm run typecheck
npm test
npm run build
npm run start
python ml/yield_baseline.py
python ml/disease_classifier.py <path-to-leaf-image.jpg>
```

### Crop Leaf Disease Classifier Configuration (Optional)
The classifier lazily loads `wambugu71/crop_leaf_diseases_vit` (~22.13 MB) once per server process and caches weights under `ml/hf_cache/` (gitignored). Optional overrides:
- `DISEASE_MODEL_ID` (default `wambugu71/crop_leaf_diseases_vit`)
- `DISEASE_CACHE_DIR` (default `ml/hf_cache`)
- `DISEASE_INIT_TIMEOUT_MS` (default `180000`)
- `DISEASE_INFER_TIMEOUT_MS` (default `30000`)
- `DISEASE_MAX_IMAGE_BYTES` (default `10485760`)
- `DISEASE_HF_OFFLINE=1` (disable Hugging Face downloads; require cached weights)

## Documentation
- [PRODUCT_DECISIONS.md](./PRODUCT_DECISIONS.md)
- [DATA_SOURCES.md](./DATA_SOURCES.md)
- [MODEL_DOCUMENTATION.md](./MODEL_DOCUMENTATION.md)
- [INTEGRATIONS.md](./INTEGRATIONS.md)
#   A g r i S p h e r e  
 