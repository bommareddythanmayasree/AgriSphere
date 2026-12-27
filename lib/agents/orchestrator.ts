import { calculateIrrigationNeed, getCropLifecycle, interpretSoilTest } from "@/lib/agronomy/engine";
import { localizeCropName } from "@/lib/i18n";
import { AppLanguage, Farm, ProvenanceMeta, SoilTestRecord, WeatherSnapshot } from "@/types";

export interface AgentTrace {
  agent: string;
  role: string;
  status: "used" | "skipped";
  summary: string;
}

export interface OrchestratorResult {
  reply: string;
  language: AppLanguage;
  agentsConsulted: AgentTrace[];
  provenance: ProvenanceMeta;
  uncertaintyNote: string;
  providerUsed: "deterministic_agents" | "configured_llm";
  intent?: "farm_advice" | "greeting" | "out_of_scope";
}

export const OFF_TOPIC_REPLY_EN =
  "I'm just confined to farming and AgriSphere topics, so I can't help with that. Please ask me questions related to your farm, crops, weather, irrigation, soil health, pests or diseases, farm tasks, market prices, government schemes, or farm finances.";

export const OFF_TOPIC_REPLY_TE =
  "క్షమించండి, నేను కేవలం వ్యవసాయం మరియు AgriSphere సంబంధిత అంశాలకే పరిమితమై ఉన్నాను. దయచేసి మీ పొలం, పంటలు, వాతావరణం, నీటిపారుదల, మట్టి ఆరోగ్యం, తెగుళ్లు లేదా రోగాలు, పొలం పనులు, మార్కెట్ ధరలు, ప్రభుత్వ పథకాలు లేదా పొలం ఆర్థిక వివరాల గురించి అడగండి.";

const OFF_TOPIC_REFUSAL_PATTERNS = [
  /confined to farming/i,
  /(?:i(?:'m| am)|sorry).{0,45}(?:only (?:help with|answer|focused on|confined to|designed for|here for)).{0,35}(?:farm|agricultur|agrisphere)/i,
  /కేవలం వ్యవసాయం.*పరిమిత/,
];

export function isOffTopicRefusal(text: string): boolean {
  const normalized = text.trim();
  if (!normalized) return false;
  if (normalized === OFF_TOPIC_REPLY_EN || normalized === OFF_TOPIC_REPLY_TE) {
    return true;
  }
  return OFF_TOPIC_REFUSAL_PATTERNS.some((pattern) => pattern.test(normalized));
}

function hasTeluguScript(text: string): boolean {
  return /[\u0C00-\u0C7F]/.test(text);
}

const GREETING_ONLY_RE =
  /^(?:hi|hii+|hello|hey+|namaste|namaskaram|vanakkam|salaam|good\s+(?:morning|afternoon|evening|night)|thanks?|thank\s+you|thx|ok|okay|help|who\s+are\s+you|what\s+can\s+you\s+do|what\s+do\s+you\s+do|హలో|హాయ్|నమస్కారం|ధన్యవాదాలు|సహాయం|నువ్వు\s+ఎవరు|మీరు\s+ఎవరు)(?:\s+agrisphere|\s+agrishield|\s+bro|\s+sir|\s+bot|\s+ai)?[\s!.?]*$/i;

export function isGreetingOrHelp(prompt: string): boolean {
  return GREETING_ONLY_RE.test(prompt.trim());
}

function hasWordMatch(text: string, terms: string[]): boolean {
  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`(?:^|[^a-z0-9\\u0C00-\\u0C7F])(?:${escaped.join("|")})(?:$|[^a-z0-9\\u0C00-\\u0C7F])`, "i");
  return re.test(text);
}

const HEALTH_TERMS_SUB = [
  "disease",
  "pesticid",
  "fungicid",
  "insecticid",
  "herbicid",
  "fungus",
  "fungal",
  "blight",
  "mildew",
  "mosaic",
  "aphid",
  "thrips",
  "borer",
  "caterpillar",
  "symptom",
  "yellowing",
  "leaf spot",
  "brown spot",
  "black spot",
  "white spot",
  "spots on",
  "leaf curl",
  "leaves curl",
  "curling leaves",
  "leaf rust",
  "stem rust",
  "yellow rust",
  "stripe rust",
  "plant virus",
  "crop damage",
  "leaf damage",
  "pest damage",
  "ఆకు",
  "పురుగు",
  "రోగం",
  "తెగులు",
  "మచ్చ",
  "పిచికారీ",
  "కలుపు",
];

const HEALTH_TERMS_WORD = [
  "leaf",
  "leaves",
  "pest",
  "pests",
  "insect",
  "insects",
  "worm",
  "worms",
  "mite",
  "mites",
  "wilt",
  "wilting",
  "rot",
  "rotting",
  "yellow",
  "spray",
  "spraying",
  "neem",
  "weed",
  "weeds",
  "mold",
  "mould",
];

const WATER_TERMS_SUB = [
  "irrigat",
  "moisture",
  "sprinkler",
  "borewell",
  "waterlog",
  "drought",
  "dry spell",
  "నీరు",
  "నీటి",
  "తడి",
  "డ్రిప్",
  "బోరు",
  "కాలువ",
  "పంపు",
];

const WATER_TERMS_WORD = [
  "water",
  "watering",
  "drip",
  "canal",
  "pump",
  "drain",
  "drainage",
  "flood",
  "flooded",
  "et0",
  "fao",
  "fao-56",
];

const SOIL_TERMS_SUB = [
  "fertil",
  "nutrient",
  "micronutrient",
  "phosphor",
  "potassium",
  "nitrogen",
  "compost",
  "vermicompost",
  "salinit",
  "organic manure",
  "organic carbon",
  "organic fertil",
  "organic farm",
  "soil ec",
  "agricultural lime",
  "మట్టి",
  "నేల",
  "ఎరువు",
  "యూరియా",
  "పోషక",
  "సేంద్రియ",
];

const SOIL_TERMS_WORD = [
  "soil",
  "soils",
  "npk",
  "ph",
  "urea",
  "dap",
  "mop",
  "manure",
  "mulch",
  "mulching",
  "clay",
  "loam",
  "sandy",
  "zinc",
  "boron",
  "gypsum",
];

const WEATHER_TERMS_SUB = [
  "weather",
  "rainfall",
  "monsoon",
  "forecast",
  "humidit",
  "temperatur",
  "cyclone",
  "climate",
  "heatwave",
  "heat wave",
  "heat stress",
  "cold wave",
  "cold stress",
  "cold weather",
  "crop season",
  "sowing season",
  "growing season",
  "వర్షం",
  "వర్షా",
  "వాతావరణం",
  "ఉష్ణోగ్రత",
  "గాలి",
  "తుఫాను",
  "ఎండ",
  "చలి",
  "ఖరీఫ్",
  "రబీ",
];

const WEATHER_TERMS_WORD = [
  "rain",
  "rains",
  "rainy",
  "raining",
  "frost",
  "wind",
  "winds",
  "windy",
  "storm",
  "storms",
  "cloud",
  "clouds",
  "cloudy",
  "sunny",
  "kharif",
  "rabi",
  "zaid",
  "hail",
];

const FINANCE_TERMS_SUB = [
  "expense",
  "revenue",
  "ledger",
  "farm finance",
  "farm income",
  "farm cost",
  "farm profit",
  "farm loss",
  "farm loan",
  "farm budget",
  "crop loan",
  "crop cost",
  "my profit",
  "my income",
  "my budget",
  "my loss",
  "my loan",
  "my cost",
  "kisan credit",
  "ఖర్చు",
  "ఆదాయం",
  "లాభం",
  "నష్టం",
  "డబ్బు",
  "రుణం",
  "పెట్టుబడి",
];

const FINANCE_TERMS_WORD = [
  "income",
  "profit",
  "kcc",
  "rupee",
  "rupees",
  "inr",
];

const SCHEME_TERMS_SUB = [
  "scheme",
  "subsid",
  "crop insuranc",
  "pm-kisan",
  "pmkisan",
  "pmfby",
  "mandi",
  "market price",
  "crop price",
  "govt scheme",
  "government scheme",
  "agri portal",
  "పథకం",
  "సబ్సిడీ",
  "బీమా",
  "మార్కెట్",
  "మండీ",
  "ధర",
  "అమ్మ",
  "ప్రభుత్వ",
];

const SCHEME_TERMS_WORD = [
  "msp",
  "enam",
  "e-nam",
  "kvk",
];

const GENERAL_FARM_TERMS_SUB = [
  "agricultur",
  "agronom",
  "agrisphere",
  "agrishield",
  "harvest",
  "germinat",
  "transplant",
  "intercrop",
  "polyhouse",
  "greenhouse",
  "nursery",
  "horticultur",
  "aquacultur",
  "livestock",
  "poultry",
  "sugarcane",
  "groundnut",
  "soybean",
  "sunflower",
  "turmeric",
  "cotton",
  "watermelon",
  "cauliflower",
  "pomegranate",
  "coriander",
  "simulation",
  "crop recommend",
  "recommend crop",
  "recommend a crop",
  "recommended crop",
  "active recommendation",
  "last recommendation",
  "post-harvest",
  "cold storage",
  "grain storage",
  "storage",
  "warehouse",
  "tractor",
  "harvester",
  "farm plot",
  "field plot",
  "growth stage",
  "crop growth",
  "plant growth",
  "farm task",
  "my tasks",
  "tasks due",
  "tasks are due",
  "early warning",
  "crop warning",
  "farm alert",
  "weather alert",
  "black gram",
  "green gram",
  "red gram",
  "bengal gram",
  "chickpea",
  "పొలం",
  "పంట",
  "విత్తన",
  "నాటు",
  "కోత",
  "దిగుబడి",
  "నిల్వ",
  "పనులు",
  "పొలం పని",
  "వరి",
  "పత్తి",
  "మిర్చి",
  "మొక్కజొన్న",
  "ఉల్లి",
  "టమాటా",
  "వేరుశనగ",
  "పసుపు",
  "చెరకు",
  "పప్పు",
  "వ్యవసాయ",
  "రైతు",
  "పశువు",
];

const GENERAL_FARM_TERMS_WORD = [
  "farm",
  "farms",
  "farming",
  "farmer",
  "farmers",
  "field",
  "fields",
  "acre",
  "acres",
  "acreage",
  "hectare",
  "hectares",
  "boundary",
  "crop",
  "crops",
  "plant",
  "plants",
  "planting",
  "planted",
  "seed",
  "seeds",
  "seedling",
  "variety",
  "varieties",
  "hybrid",
  "sow",
  "sowing",
  "sown",
  "flowering",
  "fruiting",
  "pod",
  "pods",
  "grain",
  "grains",
  "yield",
  "yields",
  "dairy",
  "cattle",
  "cow",
  "cows",
  "buffalo",
  "goat",
  "goats",
  "fodder",
  "fishery",
  "rotation",
  "spacing",
  "pruning",
  "grafting",
  "labor",
  "labour",
  "machinery",
  "tillage",
  "plough",
  "plow",
  "bund",
  "mulch",
  "paddy",
  "rice",
  "wheat",
  "maize",
  "corn",
  "onion",
  "tomato",
  "potato",
  "chilli",
  "chili",
  "peanut",
  "pulse",
  "pulses",
  "dal",
  "lentil",
  "millet",
  "ragi",
  "jowar",
  "bajra",
  "sesame",
  "mustard",
  "banana",
  "mango",
  "grape",
  "grapes",
  "citrus",
  "coconut",
  "papaya",
  "guava",
  "cucumber",
  "brinjal",
  "eggplant",
  "okra",
  "bhindi",
  "cabbage",
  "garlic",
  "ginger",
  "jute",
  "coffee",
  "rubber",
  "tobacco",
  "simulate",
  "what-if",
  "scenario",
  "scenarios",
];

function matchesAny(q: string, substrings: string[], words: string[]): boolean {
  return substrings.some((s) => q.includes(s)) || hasWordMatch(q, words);
}

export function isLikelyFarmTopic(prompt: string, farm?: Farm | null): boolean {
  const q = prompt.toLowerCase();
  if (
    matchesAny(q, HEALTH_TERMS_SUB, HEALTH_TERMS_WORD) ||
    matchesAny(q, WATER_TERMS_SUB, WATER_TERMS_WORD) ||
    matchesAny(q, SOIL_TERMS_SUB, SOIL_TERMS_WORD) ||
    matchesAny(q, WEATHER_TERMS_SUB, WEATHER_TERMS_WORD) ||
    matchesAny(q, FINANCE_TERMS_SUB, FINANCE_TERMS_WORD) ||
    matchesAny(q, SCHEME_TERMS_SUB, SCHEME_TERMS_WORD) ||
    matchesAny(q, GENERAL_FARM_TERMS_SUB, GENERAL_FARM_TERMS_WORD) ||
    q.includes("₹")
  ) {
    return true;
  }

  if (farm) {
    const farmTokens = [farm.primaryCrop, farm.primaryVariety, farm.name, farm.district]
      .filter((t): t is string => Boolean(t && t.trim().length >= 3))
      .map((t) => t.trim().toLowerCase());
    if (farmTokens.length > 0 && hasWordMatch(q, farmTokens)) {
      return true;
    }
  }

  return false;
}

interface OrchestratorInput {
  prompt: string;
  language: AppLanguage;
  farm: Farm | null;
  weather: WeatherSnapshot | null;
  soilTest: SoilTestRecord | null;
  financeSummary?: { income: number; expense: number };
}

/**
 * Multi-agent specialist orchestrator running server-side.
 * Every agent uses structured farm/weather/soil evidence and never fabricates ML accuracy.
 */
export function runAgriAgentOrchestrator(input: OrchestratorInput): OrchestratorResult {
  const { prompt, language, farm, weather, soilTest, financeSummary } = input;
  const q = prompt.toLowerCase();
  const isTe = language === "te" || hasTeluguScript(prompt);
  const cropEn = farm?.primaryCrop ?? "Crop";
  const cropDisplay = localizeCropName(farm?.primaryCrop, isTe ? "te" : "en");
  const lifecycle = getCropLifecycle(farm?.primaryCrop);

  const traces: AgentTrace[] = [];

  const asksHealth = matchesAny(q, HEALTH_TERMS_SUB, HEALTH_TERMS_WORD);
  const asksWater = matchesAny(q, WATER_TERMS_SUB, WATER_TERMS_WORD);
  const asksSoil = matchesAny(q, SOIL_TERMS_SUB, SOIL_TERMS_WORD);
  const asksWeather = matchesAny(q, WEATHER_TERMS_SUB, WEATHER_TERMS_WORD);
  const asksFinance = matchesAny(q, FINANCE_TERMS_SUB, FINANCE_TERMS_WORD) || q.includes("₹");
  const asksScheme = matchesAny(q, SCHEME_TERMS_SUB, SCHEME_TERMS_WORD);
  const asksGeneralFarm = matchesAny(q, GENERAL_FARM_TERMS_SUB, GENERAL_FARM_TERMS_WORD) ||
    isLikelyFarmTopic(prompt, farm);
  const isGreeting = isGreetingOrHelp(prompt);
  const isFarmIntent =
    asksHealth || asksWater || asksSoil || asksWeather || asksFinance || asksScheme || asksGeneralFarm;

  if (!isFarmIntent) {
    const skippedReason = isGreeting ? "Greeting / help message" : "Off-topic query declined";
    const skippedTraces: AgentTrace[] = [
      { agent: "Farm Context Agent", role: "Active crop, area & boundary context", status: "skipped", summary: skippedReason },
      { agent: "Weather Agent", role: "Forecast & rain impact", status: "skipped", summary: skippedReason },
      { agent: "Irrigation Agent", role: "FAO-56 style crop water balance", status: "skipped", summary: skippedReason },
      { agent: "Soil & Nutrient Agent", role: "Soil Health Card / pH check", status: "skipped", summary: skippedReason },
      { agent: "Crop Health Agent", role: "Safety-first pathology triage", status: "skipped", summary: skippedReason },
      { agent: "Finance Agent", role: "Farm income/expense balance", status: "skipped", summary: skippedReason },
      { agent: "Market & Scheme Agent", role: "Official portals & reference rates", status: "skipped", summary: skippedReason },
    ];

    if (isGreeting) {
      return {
        reply: isTe
          ? "నమస్కారం! నేను AgriSphere వ్యవసాయ సహాయకుడిని. మీ పొలం, పంటలు, వాతావరణం, నీటిపారుదల, మట్టి ఆరోగ్యం, తెగుళ్లు/రోగాలు, పొలం పనులు, మార్కెట్ ధరలు, ప్రభుత్వ పథకాలు లేదా పొలం ఖర్చుల గురించి అడగండి."
          : "Hello! I'm AgriSphere's farming assistant. You can ask me about your farm, crops, weather, irrigation, soil health, pests or diseases, farm tasks, market prices, government schemes, or farm finances.",
        language: isTe ? "te" : "en",
        agentsConsulted: skippedTraces,
        provenance: {
          origin: "demo_ai",
          source: "AgriSphere Topic Scope Guard",
          timestamp: new Date().toISOString(),
        },
        uncertaintyNote: "",
        providerUsed: "deterministic_agents",
        intent: "greeting",
      };
    }

    return {
      reply: isTe ? OFF_TOPIC_REPLY_TE : OFF_TOPIC_REPLY_EN,
      language: isTe ? "te" : "en",
      agentsConsulted: skippedTraces,
      provenance: {
        origin: "demo_ai",
        source: "AgriSphere Topic Scope Guard",
        timestamp: new Date().toISOString(),
      },
      uncertaintyNote: "",
      providerUsed: "deterministic_agents",
      intent: "out_of_scope",
    };
  }

  // 1. Farm Context Agent
  traces.push({
    agent: "Farm Context Agent",
    role: "Active crop, area & boundary context",
    status: farm ? "used" : "skipped",
    summary: farm
      ? `${farm.name} (${farm.totalAreaAcres.toFixed(1)} ac, ${cropEn}, stage: ${farm.growthStage ?? "unset"})`
      : "No active farm selected",
  });

  // 2. Weather Agent
  const rain48h =
    weather?.forecast7Day.slice(0, 2).reduce((sum, d) => sum + d.rainMm, 0) ?? 0;
  const heavyRain = rain48h >= 8 || (weather?.forecast7Day.some((d) => d.rainProbPct >= 65) ?? false);
  traces.push({
    agent: "Weather Agent",
    role: "Forecast & rain impact",
    status: weather ? "used" : "skipped",
    summary: weather
      ? `${weather.currentTempC}°C, ${rain48h.toFixed(1)} mm next 48h (${weather.isIllustrative ? "sample fallback" : "live Open-Meteo"})`
      : "Weather unavailable",
  });

  // 3. Irrigation Agent (FAO-56 Kc × ET0 calculation)
  const irr = farm
    ? calculateIrrigationNeed({
        cropName: farm.primaryCrop,
        stage: farm.growthStage,
        areaAcres: farm.totalAreaAcres,
        et0MmPerDay: weather?.evapotranspirationMm ?? 4.0,
        forecastRainMmNext48h: rain48h,
        irrigationMethod: farm.primaryIrrigation,
      })
    : null;
  traces.push({
    agent: "Irrigation Agent",
    role: "FAO-56 style crop water balance",
    status: irr ? "used" : "skipped",
    summary: irr
      ? `Kc=${irr.kc}, ETc=${irr.etcMmDay} mm/day, action=${irr.recommendation}`
      : "Missing farm record",
  });

  // 4. Soil Agent
  const soilEval = interpretSoilTest(soilTest, farm?.primaryCrop);
  traces.push({
    agent: "Soil & Nutrient Agent",
    role: "Soil Health Card / pH check",
    status: soilTest ? "used" : "skipped",
    summary: soilTest ? `pH=${soilTest.ph ?? "—"}, status=${soilEval.phStatus}` : "No soil test entered",
  });

  // 5. Disease & Pest Triage Agent
  traces.push({
    agent: "Crop Health Agent",
    role: "Safety-first pathology triage",
    status: asksHealth ? "used" : "skipped",
    summary: asksHealth ? "Flagged: validated CNN model required for diagnosis" : "Not triggered by query",
  });

  // 6. Finance Agent
  traces.push({
    agent: "Finance Agent",
    role: "Farm income/expense balance",
    status: asksFinance && financeSummary ? "used" : "skipped",
    summary: financeSummary
      ? `In: ₹${financeSummary.income.toLocaleString("en-IN")}, Out: ₹${financeSummary.expense.toLocaleString("en-IN")}`
      : "No ledger context passed",
  });

  // 7. Scheme & Market Agent
  traces.push({
    agent: "Market & Scheme Agent",
    role: "Official portals & reference rates",
    status: asksScheme ? "used" : "skipped",
    summary: asksScheme ? "Linked official government portals & disclaimers" : "Not triggered by query",
  });

  // Compose grounded plain-language reply
  const weatherTag = weather
    ? weather.isIllustrative
      ? isTe ? "నమూనా వాతావరణం" : "sample weather fallback"
      : isTe ? "లైవ్ Open-Meteo వాతావరణం" : "live Open-Meteo weather"
    : isTe ? "వాతావరణం అందుబాటులో లేదు" : "weather unavailable";

  let body = "";

  if (asksHealth) {
    body = isTe
      ? `${farm ? `${farm.name} (${cropDisplay}): ` : ""}ఆకులపై మచ్చలు లేదా పురుగుల లక్షణాలకు ఖచ్చితమైన రోగ నిర్ధారణ చేయడానికి ధృవీకరించబడిన AI మోడల్ ఇంకా కలపలేదు.\n\nమీరు ఇప్పుడు చేయాల్సినవి:\n1. స్పష్టమైన ఆకు ఫోటో తీసి 'పంట ఆరోగ్యం' పేజీలో భద్రపరచండి.\n2. ఆకుల కింద పురుగులు ఉన్నాయో లేదో చూడండి.\n3. ఆ ఫోటోను దగ్గరలోని వ్యవసాయ అధికారి (KVK) కి చూపించండి.`
      : `${farm ? `${farm.name} (${cropDisplay}): ` : ""}I cannot diagnose a plant disease definitively because no validated vision model is connected yet.\n\nSafe next steps:\n1. Save a clear daylight photo in Crop Health.\n2. Check under the leaves for visible pests or eggs.\n3. Share the photo with your local agricultural extension officer before buying chemicals.`;
  } else if (asksWater) {
    if (irr && farm) {
      const actionEn =
        irr.recommendation === "skip_rain"
          ? `Rain is expected (${rain48h.toFixed(1)} mm in 48h). Consider holding irrigation and re-checking soil.`
          : irr.recommendation === "rainfed_monitor"
          ? `Since this farm is rain-fed, watch soil moisture closely and conserve runoff water.`
          : `Estimated crop water need is ~${irr.etcMmDay} mm/day (Kc ${irr.kc}). For ${farm.totalAreaAcres.toFixed(1)} ac via ${farm.primaryIrrigation}, gross need is ~${irr.grossLitersPerDay.toLocaleString("en-IN")} L/day before local soil checks.`;
      const actionTe =
        irr.recommendation === "skip_rain"
          ? `వచ్చే 48 గంటల్లో వర్షం (${rain48h.toFixed(1)} mm) సూచన ఉంది. నీరు పెట్టడం కొద్దిసేపు ఆపి మళ్లీ పరిశీలించండి.`
          : `మీ పంటకు రోజుకు సుమారు ${irr.etcMmDay} mm నీరు అవసరం (Kc ${irr.kc}). ${farm.totalAreaAcres.toFixed(1)} ఎకరాలకు సుమారు ${irr.grossLitersPerDay.toLocaleString("en-IN")} లీటర్లు అవసరం కావచ్చు. పంపు ఆన్ చేసే ముందు నేలను తాకి చూడండి.`;
      body = isTe
        ? `${actionTe}\n\nఆధారం: ${weatherTag} మరియు FAO-56 పంట దశ గణన.`
        : `${actionEn}\n\nEvidence: ${weatherTag} + FAO-56 stage water balance. Always verify soil moisture by hand before irrigating.`;
    } else {
      body = isTe
        ? "నీటి లెక్క కోసం ముందుగా 'నా పొలం' లో మీ పొలం విస్తీర్ణం మరియు పంటను నమోదు చేయండి."
        : "Add your farm area and crop in My Farm so I can estimate stage-specific water needs.";
    }
  } else if (asksSoil) {
    body = isTe
      ? `${soilEval.summaryTe}\n\nసురక్షిత సూచన: మట్టి పరీక్ష లేకుండా ఎక్కువ రసాయన ఎరువులు వేయకండి. 'మరిన్ని → మట్టి పరీక్ష' లో వివరాలు నమోదు చేయండి.`
      : `${soilEval.summaryEn}\n\nSafe practice: Avoid guessing heavy fertilizer doses without a Soil Health Card or lab test. Open More → Soil Health to log tests or inspect SoilGrids satellite baseline.`;
  } else if (asksWeather) {
    body = isTe
      ? weather
        ? `ప్రస్తుత ఉష్ణోగ్రత ${weather.currentTempC}°C (${weatherTag}). వచ్చే 48 గంటల్లో అంచనా వర్షం ${rain48h.toFixed(1)} mm. ${heavyRain ? "వర్షం ఎక్కువగా ఉంటే మందుల పిచికారీ ఆపి నీరు బయటకు పోయే కాలువలను సిద్ధం చేయండి." : "పిచికారీ చేసే ముందు గాలి వేగాన్ని పరిశీలించండి."}`
        : "ప్రస్తుతం వాతావరణ సమాచారం అందుబాటులో లేదు."
      : weather
      ? `Current reading: ${weather.currentTempC}°C (${weatherTag}). Expected rainfall next 48h: ${rain48h.toFixed(1)} mm. ${heavyRain ? "Hold foliar sprays and check drainage channels before heavy rain." : "Conditions look manageable — confirm wind speed locally before spraying."}`
      : "Weather data is currently unavailable.";
  } else if (asksFinance && financeSummary) {
    const net = financeSummary.income - financeSummary.expense;
    body = isTe
      ? `మీ నమోదు ప్రకారం: ఆదాయం ₹${financeSummary.income.toLocaleString("en-IN")}, ఖర్చులు ₹${financeSummary.expense.toLocaleString("en-IN")}, నికర మిగులు ₹${net.toLocaleString("en-IN")}.`
      : `From your recorded ledger: Income ₹${financeSummary.income.toLocaleString("en-IN")}, Expenses ₹${financeSummary.expense.toLocaleString("en-IN")}, Net balance ₹${net.toLocaleString("en-IN")}.`;
  } else if (asksScheme) {
    body = isTe
      ? "ప్రభుత్వ పథకాలు, సబ్సిడీలు మరియు అధికారిక .gov.in లింకుల కోసం 'మరిన్ని → ప్రభుత్వ పథకాలు' చూడండి. మార్కెట్ ధరలు నమూనా మాత్రమే — అమ్మే ముందు e-NAM చూడండి."
      : "Open More → Govt Schemes for official .gov.in / .gov portals by country. Market prices shown inside AgriSphere are reference samples — verify live mandi rates before selling.";
  } else {
    body = isTe
      ? `${farm ? `${farm.name} (${cropDisplay}, కోత తేమ లక్ష్యం ≤${lifecycle.safeStorageMoisturePct}%): ` : ""}నేను మీ పొలం, ${weatherTag}, నీటి లెక్కలు మరియు మట్టి వివరాలను ఒకేచోట పరిశీలించగలను. నీరు, వర్షం, మట్టి, ఆకు సమస్యలు లేదా ఖర్చుల గురించి అడగండి.`
      : `${farm ? `${farm.name} (${cropDisplay}, safe harvest moisture ≤${lifecycle.safeStorageMoisturePct}%): ` : ""}I checked your farm context, ${weatherTag}, FAO-56 water estimate, and soil record. Ask me about watering today, rain impact, soil pH, leaf spots, expenses, or schemes.`;
  }

  return {
    reply: body,
    language: isTe ? "te" : "en",
    agentsConsulted: traces,
    provenance: {
      origin: weather && !weather.isIllustrative ? "verified_external" : "demo_ai",
      source: "AgriSphere Multi-Agent Rule Engine (No paid LLM key required)",
      timestamp: new Date().toISOString(),
    },
    uncertaintyNote: isTe
      ? "ఇది ధృవీకరించబడిన వైద్య/వ్యవసాయ ప్రయోగశాల సలహా కాదు. ముఖ్యమైన నిర్ణయాల ముందు స్థానిక వ్యవసాయ అధికారిని సంప్రదించండి."
      : "Structured tool-based guidance (not a live LLM). Always confirm consequential chemical, disease, or financial decisions with a local agronomist.",
    providerUsed: "deterministic_agents",
    intent: "farm_advice",
  };
}
