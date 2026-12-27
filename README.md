# 🌱 AgriSphere — Digital Farming Companion

**Smarter farming. Better decisions.**

AgriSphere is a modern, visual-first agricultural decision-support platform designed to help farmers understand farm conditions, make informed crop decisions, manage resources, and plan agricultural activities.

Built for farmers across regions, languages, and connectivity levels, AgriSphere combines machine learning, scientific data integrations, geospatial visualization, interactive simulations, and AI-powered assistance in one unified platform.

**Built with:** Next.js 15 · React 19 · TypeScript · Tailwind CSS · Python · Scikit-learn · Google Gemini · MapLibre GL JS

**Languages:** English and Telugu (`తెలుగు`)

---

## 📸 Product Preview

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

> Screenshots are captured directly from the running AgriSphere application (`http://localhost:3002`). Sample/demo farm records (Lakshmi Green Farm, Pedavadlapudi, Guntur), modeled FAO-56 estimates, and indicative market rates are explicitly identified in the application and are not represented as verified physical farm measurements.

---

## 🌾 Why AgriSphere?

Farmers often need to consult multiple tools and sources to understand soil conditions, crop suitability, irrigation requirements, weather risks, crop health, and market information.

AgriSphere brings these decision-support capabilities together in a single connected workspace.

### Core Principles

- **Farmer-first experience:** Communicates farm conditions through visual states, simple explanations, crop-specific scenes, and audio read-aloud.
- **Real farm geometry:** Supports drawing and editing actual farm boundaries using a 2D map. Field divisions are optional; land is never automatically divided into artificial plots.
- **Data transparency:** Distinguishes farmer-entered information, verified external data, sample records, and AI-generated or modeled estimates.
- **Connected intelligence:** Farm information, soil records, weather, crop recommendations, irrigation, simulations, tasks, and financial records work together.
- **Accessible interaction:** Supports English and Telugu, voice input, audio summaries, responsive layouts, and farmer-friendly workflows.

---

## 🚜 Features & Modules

AgriSphere is organized into interconnected modules covering farm management, agricultural intelligence, daily operations, and decision support.

### 1. Farm Overview & Management

#### 🏡 Home Dashboard

![AgriSphere Home Dashboard](docs/screenshots/home-dashboard.png)

A centralized dashboard that provides an overview of farm conditions and important daily activities.

**Key capabilities:**
- Farmer greeting and active farm overview.
- Ambient agricultural background with flying birds and morning sky animations.
- Live weather information through Open-Meteo.
- Crop Health watch status.
- Audio-enabled Daily Farm Briefing.
- Soil Intelligence summary.
- Irrigation overview.
- Reference yield trends.

#### 🌱 Farm Management

![AgriSphere Farm Management](docs/screenshots/farm-management.png)

A unified workspace for managing registered farms and their agricultural information.

**Key capabilities:**
- Register farms through `Add My Farm` onboarding.
- Manage crop metadata, sowing dates, and growth stages.
- Archive and restore farm records.
- Safe deletion confirmations.
- Keep farm information synchronized across application modules.

#### 🗺️ Farm Map

![AgriSphere Farm Map](docs/screenshots/farm-map.png)

A geospatial view of registered farms using MapLibre GL JS and Esri World Imagery satellite tiles.

**Key capabilities:**
- Draw and edit actual farm boundaries.
- Switch between Satellite, Roads, and Grid views.
- Track crop growth journeys.
- Create optional farmer-defined field divisions.
- Display sample farm coordinates with explicit demo-data identification.

---

### 2. Crop & Soil Intelligence

#### 🌾 Crop Recommendation

![AgriSphere Crop Recommendation](docs/screenshots/crop-recommendation.png)

An ML-powered crop suitability module that evaluates agricultural conditions to provide crop recommendations.

**Key capabilities:**
- Local scikit-learn RandomForest inference.
- Soil Health Card NPK and pH inputs.
- Seasonal rainfall information.
- Live Open-Meteo temperature and humidity.
- Top-three crop recommendations.
- Visual crop reference and comparison grid.
- One-click `Simulate This Crop` workflow.
- Handoff of recommendation context to the What-if Simulator and AI Assistant.

#### 🍃 Crop Health Screening

![AgriSphere Crop Health](docs/screenshots/crop-health.png)

A crop-aware disease screening module designed to help identify possible crop health issues.

**Key capabilities:**
- Dynamic screening registry covering 28 crops.
- 15 supported and 2 partially supported verified models.
- 11 symptom-only crops, which are not incorrectly routed through unrelated classifiers.
- Crop-specific model information.
- Symptom checklists and guidance.
- Follow-up task scheduling.

**API endpoints:**
- `POST /api/crop-health/analyze`
- `GET /api/crop-health/status`

Model registry: `data/disease-model-registry.json`

#### 🧪 Soil Intelligence

![AgriSphere Soil Intelligence](docs/screenshots/soil-intelligence.png)

A soil information workspace that combines farmer-provided soil records with external scientific baseline information.

**Key capabilities:**
- Record laboratory and Soil Health Card reports locally.
- Retrieve ISRIC SoilGrids v2.0 baseline information.
- View pH, clay, sand, silt, carbon, and nitrogen information.
- Identify external satellite baseline data separately from physical soil-test measurements.

The SoilGrids integration uses the `0–5 cm` depth layer and identifies its results as `Verified External · Satellite Baseline`.

---

### 3. Farm Operations & Planning

#### 💧 Smart Irrigation Decisions

![AgriSphere Smart Irrigation](docs/screenshots/smart-irrigation.png)

An irrigation decision-support module that combines weather information and crop-specific water requirements.

**Key capabilities:**
- Open-Meteo reference evapotranspiration (`ET₀`).
- Crop-specific FAO-56 crop coefficients (`Kc`).
- Actionable watering recommendations.
- Starting water-condition gauge.
- Watering log form.
- Seven-day visual irrigation calendar.

Soil moisture percentages based on modeled assumptions are identified as estimates until physical sensors are installed.

#### 🌻 Yield & Harvest Intelligence

![AgriSphere Yield and Harvest Intelligence](docs/screenshots/yield-harvest-intelligence.png)

A unified workspace for understanding crop progress, yield references, harvest planning, and post-harvest considerations.

**Key capabilities:**
- Yield forecasting and reference production bands.
- Evidence-backed improvement opportunities.
- Crop growth progression.
- Post-harvest safe moisture and storage planning.
- Financial outcome information.

Reference production bands are explicitly labeled `Reference Band · Not ML` rather than being presented as fabricated ML predictions.

#### 🔬 What-if Simulator

![AgriSphere What-if Simulator](docs/screenshots/what-if-simulator.png)

An interactive agricultural scenario laboratory that helps farmers explore how changing farm decisions may affect outcomes.

**Six supported decision scenarios:**
1. Irrigation
2. Crop Switch
3. Nutrients
4. Weather Risk
5. Sowing Date
6. Profit & Loss

**Key capabilities:**
- Adjust irrigation timing and quantity.
- Explore water-reduction and irrigation-frequency scenarios.
- Modify rainfall and starting soil moisture assumptions.
- Compare alternative agricultural decisions against an immutable original baseline.
- Visualize modeled scenario outcomes.

Scenario results are identified as simulations and do not modify the farmer's actual farm records.

#### 🌱 Crop Comparison in the Simulator

![AgriSphere Crop Comparison](docs/screenshots/crop-comparison.png)

A visual comparison workflow for understanding differences between selected crop scenarios.

**Key capabilities:**
- Side-by-side crop comparison.
- Draggable split-slider visualization.
- Distinct crop-specific field imagery.
- Crop-specific soil and water behavior.
- Water-flow overlays.
- Synchronized `Today → Day 7` timeline.
- Interactive soil-moisture cross-sections.
- Moisture color legends and calculated resource differences.

The comparison distinguishes upland crop root-zone behavior, such as cotton, from the standing-water balance used for rice (paddy).

The documented example includes approximately 95 cm cotton taproot and approximately 35 cm rice fibrous root-zone profiles.

#### 📋 Farm Tasks & Alerts

![AgriSphere Farm Tasks and Alerts](docs/screenshots/farm-tasks-alerts.png)

An operational hub that converts relevant farm information into actionable tasks.

**Key capabilities:**
- Weather-related alerts.
- Irrigation reminders.
- Crop-health alerts.
- Soil-related alerts.
- Duplicate-protected task suggestions.
- `Accept as Task` workflow.
- Filterable checklist: All, Pending, Overdue, Completed.
- Audio read-aloud.

---

### 4. Markets & AI Assistance

#### 📈 Markets & Selling

![AgriSphere Markets and Selling](docs/screenshots/markets-selling.png)

A workspace for exploring agricultural market information and understanding estimated selling outcomes.

**Key capabilities:**
- Market price overview.
- MSP reference comparison.
- Editable harvest-to-market transport deduction.
- Estimated net realization (`Est. Net`).
- Agricultural inputs and produce Marketplace.

Sample mandi rates are labeled `Indicative / Sample`. Farmers are reminded to verify official e-NAM prices before making selling decisions.

#### 🤖 AI Farm Assistant

![AgriSphere AI Farm Assistant](docs/screenshots/ai-farm-assistant.png)

A Google Gemini-powered assistant that provides contextual agricultural guidance using information available within AgriSphere.

**Key capabilities:**
- Server-side Gemini integration.
- Farm-context-aware conversations.
- Weather and soil information.
- FAO-56 water-balance context.
- Farm task context.
- Crop Recommendation and What-if Simulation summaries.
- English and Telugu voice input.
- `Ask by Voice` interaction.
- Deterministic fallback when the AI service is offline or rate-limited.

**API endpoint:** `POST /api/assistant`

---

## 🔗 Connected Intelligence Workflow

AgriSphere is designed as a connected agricultural decision-support ecosystem rather than a collection of isolated tools.

```text
                FARM PROFILE
                     |
          +----------+----------+
          |                     |
      FARM MAP              SOIL DATA
          |                     |
          +----------+----------+
                     |
              WEATHER DATA
                     |
          +----------+----------+
          |                     |
    CROP RECOMMENDATION    SOIL INTELLIGENCE
          |                     |
          +----------+----------+
                     |
             WHAT-IF SIMULATOR
                     |
          +----------+----------+
          |                     |
    IRRIGATION PLANNING    YIELD & HARVEST
          |                     |
          +----------+----------+
                     |
             FARM TASKS & ALERTS
                     |
              AI FARM ASSISTANT
```

The application shares farm context across its modules to support more consistent agricultural decision-making.

---

## 🧭 Application Routes

| Route | Description |
|---|---|
| `/` | Home Dashboard |
| `/farms` | Farm Management and interactive 2D Farm Map |
| `/crop-intelligence` | ML Crop Recommendation and crop reference guide |
| `/crop-health` | Crop disease screening and symptom guidance |
| `/soil` | Soil Health Card records and SoilGrids integration |
| `/irrigation` | FAO-56 irrigation decisions and watering calendar |
| `/weather` | Open-Meteo forecast and NASA POWER agro-climate |
| `/yield-forecast` | Yield and Harvest Intelligence |
| `/simulate` | Six-scenario What-if Simulator |
| `/tasks` | Farm Tasks and Alerts |
| `/finance` | Money In / Money Out / Balance ledger |
| `/market-intelligence` | Markets and Selling |
| `/schemes` | Government scheme discovery |
| `/assistant` | Gemini AI Farm Assistant |
| `/settings` | Language, units, backup, and reset settings |

**Additional routes:** Legacy routes `/post-harvest`, `/marketplace`, `/more`, and `/preview/*` remain available.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js 15 App Router, React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS |
| UI Components | Radix UI |
| Geospatial | MapLibre GL JS |
| Satellite Imagery | Esri World Imagery |
| Crop Recommendation | Python, Scikit-learn, RandomForest |
| Disease Classification | Python, PyTorch, Transformers |
| AI Assistant | Google Gemini (`@google/genai`) |
| Weather | Open-Meteo |
| Soil Data | ISRIC SoilGrids v2.0 |
| Agro-climate | NASA POWER |
| Irrigation Methodology | FAO-56 |
| Voice | Web Speech API |
| Internationalization | English and Telugu |

### AI & Machine Learning Components

| Component | Implementation |
|---|---|
| Crop Recommendation | `ml/predict_crop.py` |
| Disease Classification Worker | `ml/disease_worker.py` |
| Yield Baseline | `ml/yield_baseline.py` |
| Disease Model Registry | `data/disease-model-registry.json` |
| AI Farm Assistant | Google Gemini server-side integration |

### External Data Integrations

| Source | Purpose |
|---|---|
| Open-Meteo | Weather and reference evapotranspiration |
| ISRIC SoilGrids v2.0 | Global soil baseline information |
| NASA POWER | Agro-climatic information |
| FAO-56 | Crop water requirement and irrigation methodology |
| Esri World Imagery | Satellite map visualization |

Open-Meteo, SoilGrids, and NASA POWER integrations use free, keyless public data access.

---

## 🚀 Getting Started

### Prerequisites

- Node.js
- npm
- Python 3.12 for Python-based ML components
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/bommareddythanmayasree/AgriSphere.git
cd AgriSphere
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env.local` file in the project root.

```env
GEMINI_API_KEY=your_gemini_api_key
```

Add any optional model configuration variables only when required.

Never commit `.env.local` or expose API keys in client-side code.

### 4. Start the Development Server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

---

## 🧪 Verification & Development Commands

Run the following commands to verify the application.

**TypeScript checks**

```bash
npm run typecheck
```

**Automated tests**

```bash
npm test
```

**Production build**

```bash
npm run build
```

**Start production server locally**

```bash
npm run start
```

**Run the yield baseline**

```bash
python ml/yield_baseline.py
```

**Run the disease classifier**

```bash
python ml/disease_classifier.py <path-to-leaf-image.jpg>
```

---

## 🍃 Crop Disease Classifier Configuration

The disease classifier supports lazy model initialization and caches downloaded weights under `ml/hf_cache/`.

Default model:

`wambugu71/crop_leaf_diseases_vit`

Approximate model size: `22.13 MB`.

Optional environment variables:

| Variable | Default / Purpose |
|---|---|
| `DISEASE_MODEL_ID` | `wambugu71/crop_leaf_diseases_vit` |
| `DISEASE_CACHE_DIR` | `ml/hf_cache` |
| `DISEASE_INIT_TIMEOUT_MS` | `180000` |
| `DISEASE_INFER_TIMEOUT_MS` | `30000` |
| `DISEASE_MAX_IMAGE_BYTES` | `10485760` |
| `DISEASE_HF_OFFLINE` | Set to `1` to disable Hugging Face downloads and require cached weights |

Model weights and cache files should not be committed to Git.

---

## 📚 Project Documentation

Additional technical and product documentation:

- [Product Decisions](./PRODUCT_DECISIONS.md)
- [Data Sources](./DATA_SOURCES.md)
- [Model Documentation](./MODEL_DOCUMENTATION.md)
- [Integrations](./INTEGRATIONS.md)

---

## 🔐 Data Transparency & Responsible Use

AgriSphere distinguishes between different types of information to avoid presenting estimates as verified farm measurements.

| Data Classification | Meaning |
|---|---|
| `farmer_entered` | Information provided by the farmer |
| `verified_external` | Information retrieved from external scientific or public data sources |
| `sample` | Demonstration or sample records |
| `demo_ai` | AI-generated or demonstration information |

Important considerations:

- Weather information depends on external API availability.
- SoilGrids provides a satellite-derived global baseline, not a replacement for laboratory soil testing.
- Modeled soil moisture is not equivalent to a physical sensor measurement.
- Crop recommendations are decision-support outputs, not guaranteed yield outcomes.
- Disease screening results require appropriate verification and should not replace expert diagnosis.
- Market reference prices should be checked against official sources before selling.
- Simulated scenarios do not represent guaranteed future outcomes.

AgriSphere is intended to support agricultural decisions, not replace farmer judgment or qualified agricultural expertise.

---

## 🗺️ Future Scope

Potential areas for further development include:

- Integration with physical farm sensors.
- More regional crop and disease models.
- Improved localized agricultural datasets.
- Expanded Telugu voice interactions.
- Additional farm-level predictive intelligence.
- More regional market and agricultural scheme integrations.

---

## 🤝 Contributing

Contributions, suggestions, and improvements are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Test the application.
5. Submit a pull request with a clear description.

---

## 📄 License

Add the applicable license information here before distributing or reusing the project.

---

<p align="center">
  <strong>AgriSphere 🌱</strong><br />
  Smarter farming. Better decisions.
</p>
