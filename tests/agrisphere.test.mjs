import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";

test("seed farms enforce zero automatic plot subdivisions", () => {
  const raw = fs.readFileSync(path.resolve("data/farms.seed.json"), "utf8");
  const farms = JSON.parse(raw);
  assert.ok(Array.isArray(farms) && farms.length >= 1, "At least one sample farm exists");
  for (const farm of farms) {
    assert.deepEqual(
      farm.fields,
      [],
      `Farm ${farm.id} must not pre-populate artificial field subdivisions`
    );
    assert.ok(farm.boundary.length >= 3, `Farm ${farm.id} has a valid outer polygon`);
  }
});

test("3D digital twin artifact remains removed", () => {
  assert.equal(
    fs.existsSync(path.resolve("components/spatial/FarmDigitalTwin.tsx")),
    false,
    "Decorative 3D digital twin must stay removed"
  );
});

test("all required product documentation files exist", () => {
  const required = [
    "PRODUCT_DECISIONS.md",
    "DATA_SOURCES.md",
    "MODEL_DOCUMENTATION.md",
    "INTEGRATIONS.md",
    "README.md",
  ];
  for (const doc of required) {
    assert.equal(fs.existsSync(path.resolve(doc)), true, `Missing ${doc}`);
  }
});

test("weather API requests daily mean humidity and omits fake monthly normals for live mode", () => {
  const src = fs.readFileSync(path.resolve("app/api/weather/route.ts"), "utf8");
  assert.match(src, /relative_humidity_2m_mean/, "Must fetch daily mean humidity instead of copying current humidity");
  assert.match(src, /rainfallHistory:\s*\[\]/, "Live weather must not inject Nashik fallback monthly rainfall bars");
});

test("yield module uses crop-specific typical yield bands instead of hardcoded constants", () => {
  const src = fs.readFileSync(path.resolve("features/yield-forecast/YieldForecastModule.tsx"), "utf8");
  assert.match(src, /getCropLifecycle\(/, "YieldForecastModule must read crop-specific yield range");
  assert.doesNotMatch(src, /acres\s*\*\s*7\.5/, "Hardcoded 7.5 q/ac must be removed");
});

test("crop health endpoint forwards real HTTP call when external model URL is configured", () => {
  const src = fs.readFileSync(path.resolve("app/api/crop-health/analyze/route.ts"), "utf8");
  assert.match(src, /await fetch\(externalModelUrl/, "Must actually call external model URL instead of stubbing true");
});

test("irrigation module connects to live FAO-56 engine and weather ET0", () => {
  const src = fs.readFileSync(path.resolve("features/irrigation/IrrigationModule.tsx"), "utf8");
  assert.match(src, /calculateIrrigationNeed\(/, "IrrigationModule must use FAO-56 water balance");
  assert.match(src, /getWeatherSnapshot\(/, "IrrigationModule must load weather ET0 and 48h rain");
});

test("agronomy engine defines distinct lifecycles for major crops", () => {
  const src = fs.readFileSync(path.resolve("lib/agronomy/engine.ts"), "utf8");
  for (const crop of ["cotton", "wheat", "rice", "onion", "maize", "soybean"]) {
    assert.match(src, new RegExp(`${crop}:\\s*\\{`), `Missing crop lifecycle spec for ${crop}`);
  }
});

test("spherical polygon area math returns positive acreage for realistic farm", () => {
  const ring = [
    { lng: 80.5671, lat: 16.4316 },
    { lng: 80.5692, lat: 16.4317 },
    { lng: 80.5694, lat: 16.4301 },
    { lng: 80.5680, lat: 16.4298 },
    { lng: 80.5670, lat: 16.4304 },
  ];
  const R = 6378137;
  let areaSqM = 0;
  for (let i = 0; i < ring.length; i++) {
    const p1 = ring[i];
    const p2 = ring[(i + 1) % ring.length];
    const lon1 = (p1.lng * Math.PI) / 180;
    const lon2 = (p2.lng * Math.PI) / 180;
    const lat1 = (p1.lat * Math.PI) / 180;
    const lat2 = (p2.lat * Math.PI) / 180;
    areaSqM += (lon2 - lon1) * (2 + Math.sin(lat1) + Math.sin(lat2));
  }
  const acres = Math.abs((areaSqM * R * R) / 2) / 4046.8564224;
  assert.ok(acres > 5 && acres < 15, `Expected realistic farm size, got ${acres.toFixed(2)} acres`);
});

test("map defaults to Esri satellite imagery and exposes GPS + layer switching", () => {
  const src = fs.readFileSync(path.resolve("components/spatial/FarmBoundaryMap.tsx"), "utf8");
  assert.match(src, /World_Imagery/, "Must use satellite imagery by default so farmers see fields not city streets");
  assert.match(src, /navigator\.geolocation/, "Must support explicit GPS location lookup");
});

test("simulation engine implements all 6 distinct what-if scenarios", () => {
  const src = fs.readFileSync(path.resolve("lib/simulation/engine.ts"), "utf8");
  for (const fn of [
    "simulateIrrigation",
    "simulateCropSwitch",
    "simulateFertilizer",
    "simulateWeatherRisk",
    "simulateSowingDate",
    "simulateFinance",
  ]) {
    assert.match(src, new RegExp(`export function ${fn}`), `Missing ${fn}`);
  }
});

test("homepage integrates Add My Farm modal and Simulate action directly", () => {
  const src = fs.readFileSync(path.resolve("features/overview/OverviewDashboard.tsx"), "utf8");
  assert.match(src, /AddMyFarmModal/, "Homepage must mount AddMyFarmModal directly");
  assert.match(src, /\/simulate/, "Homepage must link prominently to /simulate");
  assert.match(src, /Daily Farm Brief/, "Homepage must render Daily Farm Brief");
});

test("Gemini API key stays strictly server-side and .env.local is gitignored", () => {
  const gi = fs.readFileSync(path.resolve(".gitignore"), "utf8");
  assert.match(gi, /\.env\.local/, ".gitignore must exclude .env.local");

  const assistantUi = fs.readFileSync(path.resolve("features/ai-assistant/AssistantModule.tsx"), "utf8");
  assert.doesNotMatch(assistantUi, /GEMINI_API_KEY/, "Client UI must never reference GEMINI_API_KEY");
  assert.doesNotMatch(assistantUi, /@google\/genai/, "Client UI must never import @google/genai directly");
});

test("trained crop recommendation ML artifact and metrics exist locally", () => {
  assert.equal(fs.existsSync(path.resolve("ml/artifacts/crop_recommender.joblib")), true);
  const metrics = JSON.parse(fs.readFileSync(path.resolve("ml/artifacts/crop_metrics.json"), "utf8"));
  assert.equal(metrics.num_crops, 22);
  assert.ok(metrics.test_top3_accuracy >= 0.95);
});

test("early warning engine covers all 6 required hazard categories", () => {
  const src = fs.readFileSync(path.resolve("lib/agronomy/earlyWarning.ts"), "utf8");
  for (const cat of [
    "heat_stress",
    "heavy_rainfall",
    "dry_spell",
    "water_stress",
    "stage_vulnerability",
    "disease_conducive_weather",
  ]) {
    assert.match(src, new RegExp(cat), `Missing warning category ${cat}`);
  }
});

test("disease classifier uses extensible multi-model crop registry and persistent worker", () => {
  const registry = JSON.parse(fs.readFileSync(path.resolve("data/disease-model-registry.json"), "utf8"));
  assert.ok(Array.isArray(registry.crops) && registry.crops.length >= 28, "Registry must cover all 28 audited crops");
  assert.ok(Object.keys(registry.models).length >= 15, "Registry must define verified models");

  // Verify every crop in data/crops.json exists in the disease coverage registry
  const coreCrops = JSON.parse(fs.readFileSync(path.resolve("data/crops.json"), "utf8"));
  for (const crop of coreCrops) {
    const matched = registry.crops.some(
      (entry) =>
        entry.aliases.includes(crop.id) ||
        entry.displayName.toLowerCase() === crop.name.toLowerCase()
    );
    assert.ok(matched, `Core crop ${crop.name} (${crop.id}) missing from disease-model-registry.json`);
  }

  // Verify every supported/partial crop points to a real model in registry.models
  for (const entry of registry.crops) {
    if (entry.coverageStatus === "supported" || entry.coverageStatus === "partial") {
      assert.ok(entry.primaryModelId, `Crop ${entry.cropId} must specify primaryModelId`);
      assert.ok(registry.models[entry.primaryModelId], `Model ${entry.primaryModelId} missing for ${entry.cropId}`);
    } else {
      assert.equal(entry.primaryModelId, null, `Unsupported crop ${entry.cropId} must not silently route to a model`);
    }
  }

  const workerPy = fs.readFileSync(path.resolve("ml/disease_worker.py"), "utf8");
  assert.match(workerPy, /disease-model-registry\.json/);
  assert.match(workerPy, /timm_convnext/);
  assert.match(workerPy, /transformers_vit/);
  assert.match(workerPy, /crop_mismatch/);
  assert.match(workerPy, /__AGRI_JSON__:/);
  assert.match(workerPy, /Do NOT apply chemical/);

  const workerTs = fs.readFileSync(path.resolve("lib/ml/diseaseWorker.ts"), "utf8");
  assert.match(workerTs, /__agriDiseaseWorker/);
  assert.match(workerTs, /MAX_IMAGE_BYTES/);
  assert.match(workerTs, /initPromise/);

  const statusRoute = fs.readFileSync(path.resolve("app/api/crop-health/status/route.ts"), "utf8");
  assert.match(statusRoute, /export async function GET/);
  assert.doesNotMatch(statusRoute, /analyzeLeafImage/);

  const analyzeRoute = fs.readFileSync(path.resolve("app/api/crop-health/analyze/route.ts"), "utf8");
  assert.match(analyzeRoute, /resolveCropDiseaseRoute/);
  assert.match(analyzeRoute, /unsupported_crop/);
  assert.match(analyzeRoute, /oversized_image/);
  assert.match(analyzeRoute, /413/);
  assert.match(analyzeRoute, /invalid_image/);

  const ui = fs.readFileSync(path.resolve("features/crop-health/CropHealthModule.tsx"), "utf8");
  assert.match(ui, /DISEASE_REGISTRY/);
  assert.match(ui, /Preparing the crop health analysis system/);
  assert.match(ui, /Retry Analysis/);
  assert.match(ui, /handleRetryAnalysis/);
});

test("assistant chatbot enforces strict farming/AgriSphere topic scope", () => {
  const orchestrator = fs.readFileSync(path.resolve("lib/agents/orchestrator.ts"), "utf8");
  assert.match(orchestrator, /OFF_TOPIC_REPLY_EN/);
  assert.match(orchestrator, /OFF_TOPIC_REPLY_TE/);
  assert.match(orchestrator, /confined to farming and AgriSphere topics/);
  assert.match(orchestrator, /intent:\s*"out_of_scope"/);
  assert.match(orchestrator, /isOffTopicRefusal/);
  assert.match(orchestrator, /isGreetingOrHelp/);
  assert.match(orchestrator, /isLikelyFarmTopic/);

  const gemini = fs.readFileSync(path.resolve("lib/agents/gemini.ts"), "utf8");
  assert.match(gemini, /STRICT TOPIC SCOPE/);
  assert.match(gemini, /OFF_TOPIC_REPLY_EN/);
  assert.match(gemini, /OFF_TOPIC_REPLY_TE/);
  assert.match(gemini, /DO NOT answer the question/);
  assert.match(gemini, /agentOutput\.intent === "farm_advice"/);

  const route = fs.readFileSync(path.resolve("app/api/assistant/route.ts"), "utf8");
  assert.match(route, /isOffTopicRefusal/);
  assert.match(route, /offTopic:\s*declinedOffTopic/);
  assert.match(route, /Off-topic query declined/);
});

test("crop recommendation runs purely in Node.js without Python spawn", () => {
  assert.equal(fs.existsSync(path.resolve("ml/artifacts/crop_recommender.json")), true);
  const model = JSON.parse(fs.readFileSync(path.resolve("ml/artifacts/crop_recommender.json"), "utf8"));
  assert.equal(model.numTrees, 200);
  assert.equal(model.classes.length, 22);
  assert.deepEqual(model.features, ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]);

  const route = fs.readFileSync(path.resolve("app/api/crop-recommend/route.ts"), "utf8");
  assert.match(route, /predictTopCrops/);
  assert.doesNotMatch(route, /child_process/);
  assert.doesNotMatch(route, /spawn\(/);

  const ui = fs.readFileSync(path.resolve("features/crop-intelligence/CropIntelligenceModule.tsx"), "utf8");
  assert.match(ui, /recResult\?\.status === "error"/);
});
