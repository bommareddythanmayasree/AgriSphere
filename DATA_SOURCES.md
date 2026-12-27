# AgriSphere — Data Sources & Provenance

Every data point in AgriSphere carries a `DataOrigin` provenance tag (`farmer_entered`, `verified_external`, `sample`, `model_prediction`, `simulated`, `demo_ai`, `reference`).

## External Keyless APIs (Live When Online)

| Provider | Endpoint Used | License / Access | Coverage | Update Frequency | Limitations & Fallback |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Open-Meteo** | `https://api.open-meteo.com/v1/forecast` | Free non-commercial open API (CC BY 4.0 data attribution) | Global | Hourly / 7-day forecast + daily ET₀ | Requires internet; falls back to clearly labelled `data/weather.json` sample profile on timeout/offline. |
| **ISRIC SoilGrids v2.0** | `https://rest.isric.org/soilgrids/v2.0/properties/query` | CC BY 4.0 | Global (250 m resolution, 0–5 cm depth) | Static global modeled baseline | Satellite/modeled topsoil average — **not** a substitute for a physical lab/Soil Health Card test. Returns HTTP 503 message cleanly if unreachable. |
| **NASA POWER** | `https://power.larc.nasa.gov/api/temporal/daily/point` | Public domain / NASA open data | Global | Daily (~2–3 day latency) | Used for recent 14-day rainfall & solar radiation context. Hidden/skipped gracefully if offline. |
| **OpenStreetMap Tiles** | `https://tile.openstreetmap.org/{z}/{x}/{y}.png` | ODbL © OpenStreetMap contributors | Global | Continuous | Optional `Roads` basemap toggle inside MapLibre GL. |
| **Esri World Imagery** | `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}` | Esri Free Basemap Attribution | Global | Periodic satellite mosaic | **Default farm basemap** so farmers see fields, bunds, trees, and soil rather than city streets. Falls back to offline `Grid` mode. |
| **OSM Nominatim Geocoder** | `GET /api/geocode` (`nominatim.openstreetmap.org/search`) | ODbL © OpenStreetMap | Global | Live search | Keyless place search in `Add My Farm` onboarding; falls back cleanly to GPS or manual map tap when offline. |

## Reference & Illustrative Local Datasets (`data/*.json`)
- `data/farms.seed.json` — Two unified sample farms (no auto-generated plots).
- `data/crops.json` — General agronomic reference baselines (duration, water need, NPK ranges, sowing windows).
- `data/mandi.json` — **Sample mandi rates only** (NOT live Agmarknet / e-NAM feeds). Users are linked directly to official portals before selling.
- `data/marketplace.json` — **Sample directory listings only** (no real payments or escrow).
- `data/schemes.json` — Publicly available central scheme summaries linking directly to official `.gov.in` portals (`pmkisan.gov.in`, `pmfby.gov.in`, `pmksy.gov.in`, `soilhealth.dac.gov.in`, `enam.gov.in`, `myscheme.gov.in`).
- `data/weather.json`, `data/yield.json`, `data/finance.seed.json`, `data/irrigation.json` — Offline fallback and illustrative seed records clearly labelled inside the UI.
