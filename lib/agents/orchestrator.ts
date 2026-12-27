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
  const isTe = language === "te";
  const cropEn = farm?.primaryCrop ?? "Crop";
  const cropDisplay = localizeCropName(farm?.primaryCrop, language);
  const lifecycle = getCropLifecycle(farm?.primaryCrop);

  const traces: AgentTrace[] = [];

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
  const asksHealth =
    q.includes("disease") ||
    q.includes("leaf") ||
    q.includes("pest") ||
    q.includes("spot") ||
    q.includes("yellow") ||
    q.includes("ఆకు") ||
    q.includes("పురుగు") ||
    q.includes("రోగం");
  traces.push({
    agent: "Crop Health Agent",
    role: "Safety-first pathology triage",
    status: asksHealth ? "used" : "skipped",
    summary: asksHealth ? "Flagged: validated CNN model required for diagnosis" : "Not triggered by query",
  });

  // 6. Finance Agent
  const asksFinance =
    q.includes("money") ||
    q.includes("cost") ||
    q.includes("profit") ||
    q.includes("expense") ||
    q.includes("ఖర్చు") ||
    q.includes("ఆదాయం") ||
    q.includes("డబ్బు");
  traces.push({
    agent: "Finance Agent",
    role: "Farm income/expense balance",
    status: asksFinance && financeSummary ? "used" : "skipped",
    summary: financeSummary
      ? `In: ₹${financeSummary.income.toLocaleString("en-IN")}, Out: ₹${financeSummary.expense.toLocaleString("en-IN")}`
      : "No ledger context passed",
  });

  // 7. Scheme & Market Agent
  const asksScheme =
    q.includes("scheme") ||
    q.includes("subsid") ||
    q.includes("insurance") ||
    q.includes("price") ||
    q.includes("market") ||
    q.includes("పథకం") ||
    q.includes("ధర");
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
  } else if (q.includes("water") || q.includes("irrigat") || q.includes("moisture") || q.includes("నీరు") || q.includes("తడి")) {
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
  } else if (q.includes("soil") || q.includes("fertil") || q.includes("ph") || q.includes("మట్టి") || q.includes("ఎరువు")) {
    body = isTe
      ? `${soilEval.summaryTe}\n\nసురక్షిత సూచన: మట్టి పరీక్ష లేకుండా ఎక్కువ రసాయన ఎరువులు వేయకండి. 'మరిన్ని → మట్టి పరీక్ష' లో వివరాలు నమోదు చేయండి.`
      : `${soilEval.summaryEn}\n\nSafe practice: Avoid guessing heavy fertilizer doses without a Soil Health Card or lab test. Open More → Soil Health to log tests or inspect SoilGrids satellite baseline.`;
  } else if (q.includes("weather") || q.includes("rain") || q.includes("వర్షం") || q.includes("వాతావరణం")) {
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
    language,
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
  };
}
