import { calculateIrrigationNeed, getCropLifecycle, interpretSoilTest } from "@/lib/agronomy/engine";
import { formatINR } from "@/lib/format";
import { generateId } from "@/lib/utils";
import { Farm, SimulationOutcome, SoilTestRecord, WeatherSnapshot } from "@/types";

export interface SimContext {
  farm: Farm;
  weather: WeatherSnapshot | null;
  soilTest: SoilTestRecord | null;
  ledgerTotals: { income: number; expense: number };
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function simulateIrrigation(
  ctx: SimContext,
  opts: { delayDays: number; waterReductionPct: number; extraRainMm: number }
): SimulationOutcome {
  const { farm, weather } = ctx;
  const et0 = weather?.evapotranspirationMm && weather.evapotranspirationMm > 0 ? weather.evapotranspirationMm : 4.2;
  const baseRain48 = weather
    ? weather.forecast7Day.slice(0, 2).reduce((s, d) => s + d.rainMm, 0)
    : 0;

  const base = calculateIrrigationNeed({
    cropName: farm.primaryCrop,
    stage: farm.growthStage,
    areaAcres: Math.max(farm.totalAreaAcres, 1),
    et0MmPerDay: et0,
    forecastRainMmNext48h: baseRain48,
    irrigationMethod: farm.primaryIrrigation,
  });

  const alt = calculateIrrigationNeed({
    cropName: farm.primaryCrop,
    stage: farm.growthStage,
    areaAcres: Math.max(farm.totalAreaAcres, 1),
    et0MmPerDay: et0,
    forecastRainMmNext48h: baseRain48 + opts.extraRainMm,
    irrigationMethod: farm.primaryIrrigation,
  });

  const appliedFactor = Math.max(0.2, 1 - opts.waterReductionPct / 100);
  const simLiters = Math.round(alt.grossLitersPerDay * appliedFactor);
  const deficitMm = Number((base.etcMmDay * Math.max(0, opts.delayDays) - alt.effectiveRainMmDay).toFixed(1));
  const risky = deficitMm > 14 || (farm.growthStage === "Flowering" && opts.delayDays >= 4 && opts.extraRainMm < 10);

  return {
    id: generateId("sim"),
    type: "irrigation",
    title: "Irrigation What-If Simulation",
    titleTe: "నీటి పారుదల అంచనా",
    farmId: farm.id,
    farmName: farm.name,
    summary: risky
      ? `Delaying ${opts.delayDays} day(s) or cutting water by ${opts.waterReductionPct}% creates ~${Math.max(0, deficitMm)} mm estimated crop deficit during ${farm.growthStage ?? "active"} growth.`
      : `With +${opts.extraRainMm} mm rain and ${opts.waterReductionPct}% water reduction, root-zone stress stays manageable in this estimate.`,
    summaryTe: risky
      ? `${opts.delayDays} రోజులు ఆలస్యం చేస్తే సుమారు ${Math.max(0, deficitMm)} mm నీటి లోటు రావచ్చు.`
      : `ఈ మార్పుతో నీటి ఒత్తిడి తక్కువగా ఉండే అవకాశం ఉంది.`,
    metrics: [
      { label: "Daily Water Needed", labelTe: "రోజువారీ నీరు", baseline: `${base.grossLitersPerDay.toLocaleString("en-IN")} L`, simulated: `${simLiters.toLocaleString("en-IN")} L`, delta: `${simLiters - base.grossLitersPerDay >= 0 ? "+" : ""}${(simLiters - base.grossLitersPerDay).toLocaleString("en-IN")} L`, tone: simLiters <= base.grossLitersPerDay ? "good" : "caution" },
      { label: "Expected Rain (48h)", labelTe: "అంచనా వర్షం", baseline: `${baseRain48.toFixed(1)} mm`, simulated: `${(baseRain48 + opts.extraRainMm).toFixed(1)} mm`, tone: "neutral" },
      { label: "Estimated Water Deficit", labelTe: "నీటి లోటు", baseline: "0.0 mm", simulated: `${Math.max(0, deficitMm)} mm`, tone: risky ? "caution" : "good" },
    ],
    consequences: [
      risky
        ? "Flowering and fruit-setting stages are sensitive to sudden water deficits; verify topsoil moisture physically."
        : "Lower pump runtime reduces electricity cost and water loss without exceeding typical stage buffer.",
      opts.extraRainMm >= 10
        ? "Additional rainfall offsets immediate irrigation — check drainage furrows to avoid waterlogging."
        : "No major rainfall offset assumed; plan early-morning watering to reduce evaporation.",
    ],
    consequencesTe: [
      risky ? "పూత దశలో నీటి లోటు వల్ల దిగుబడి తగ్గే అవకాశం ఉంది." : "నీరు మరియు విద్యుత్ ఆదా అయ్యే అవకాశం ఉంది.",
    ],
    assumptions: [
      `FAO-56 single-crop estimate: ET₀=${et0} mm/day × Kc=${base.kc}`,
      `Irrigation efficiency assumed for ${farm.primaryIrrigation}`,
      weather?.isIllustrative ? "Uses sample fallback weather (Open-Meteo unavailable)." : "Uses live Open-Meteo ET₀ and 48h precipitation.",
    ],
    missingData: [
      "No live underground soil moisture sensor installed; root-zone starting wetness is estimated.",
      ...(farm.totalAreaAcres <= 0 ? ["Farm area not set; defaulted to 1 acre for comparison."] : []),
    ],
    confidenceNote: "Simulated planning estimate only — never replaces physical soil checks.",
    inputsUsed: { delayDays: opts.delayDays, waterReductionPct: opts.waterReductionPct, extraRainMm: opts.extraRainMm },
    createdAt: new Date().toISOString(),
  };
}

export function simulateCropSwitch(
  ctx: SimContext,
  opts: { alternativeCrop: string }
): SimulationOutcome {
  const { farm, soilTest } = ctx;
  const baseSpec = getCropLifecycle(farm.primaryCrop);
  const altSpec = getCropLifecycle(opts.alternativeCrop);
  const baseDays = baseSpec.stages.reduce((s, st) => s + st.daysTypical, 0);
  const altDays = altSpec.stages.reduce((s, st) => s + st.daysTypical, 0);
  const baseKcAvg = Number((baseSpec.stages.reduce((s, st) => s + st.kc, 0) / baseSpec.stages.length).toFixed(2));
  const altKcAvg = Number((altSpec.stages.reduce((s, st) => s + st.kc, 0) / altSpec.stages.length).toFixed(2));
  const soilFit =
    soilTest?.ph != null
      ? soilTest.ph >= altSpec.idealPhRange[0] && soilTest.ph <= altSpec.idealPhRange[1]
        ? "Fits recorded pH"
        : `Outside ideal pH (${altSpec.idealPhRange[0]}–${altSpec.idealPhRange[1]})`
      : "No soil pH recorded";

  const acres = Math.max(farm.totalAreaAcres, 1);
  return {
    id: generateId("sim"),
    type: "crop",
    title: `Crop Switch: ${baseSpec.displayName} → ${altSpec.displayName}`,
    titleTe: `పంట మార్పు: ${baseSpec.displayNameTe} → ${altSpec.displayNameTe}`,
    farmId: farm.id,
    farmName: farm.name,
    summary: `Switching to ${altSpec.displayName} changes cycle duration by ${altDays - baseDays} days and average crop water factor (Kc) from ${baseKcAvg} to ${altKcAvg}.`,
    summaryTe: `${altSpec.displayNameTe} పంటకు ${altDays} రోజులు మరియు సగటు నీటి అవసరం Kc ${altKcAvg}.`,
    metrics: [
      { label: "Growing Duration", labelTe: "పంట కాలం", baseline: `${baseDays} days`, simulated: `${altDays} days`, delta: `${altDays - baseDays >= 0 ? "+" : ""}${altDays - baseDays} days`, tone: altDays <= baseDays ? "good" : "neutral" },
      { label: "Avg Water Factor (Kc)", labelTe: "నీటి అవసరం (Kc)", baseline: String(baseKcAvg), simulated: String(altKcAvg), tone: altKcAvg <= baseKcAvg ? "good" : "caution" },
      { label: "Reference Yield Band", labelTe: "సూచన దిగుబడి", baseline: `${Math.round(baseSpec.typicalYieldPerAcreQ[0] * acres)}–${Math.round(baseSpec.typicalYieldPerAcreQ[1] * acres)} q`, simulated: `${Math.round(altSpec.typicalYieldPerAcreQ[0] * acres)}–${Math.round(altSpec.typicalYieldPerAcreQ[1] * acres)} q`, tone: "neutral" },
      { label: "Soil pH Compatibility", labelTe: "మట్టి అనుకూలత", baseline: `${baseSpec.idealPhRange[0]}–${baseSpec.idealPhRange[1]}`, simulated: soilFit, tone: soilFit.includes("Fits") ? "good" : "caution" },
    ],
    consequences: [
      altKcAvg > baseKcAvg
        ? `${altSpec.displayName} generally requires more seasonal water than ${baseSpec.displayName}.`
        : `${altSpec.displayName} typically demands equal or less water than ${baseSpec.displayName}.`,
      `Safe post-harvest moisture ceiling changes to ≤ ${altSpec.safeStorageMoisturePct}%.`,
    ],
    consequencesTe: [`నిల్వ సమయంలో సురక్షిత తేమ ≤ ${altSpec.safeStorageMoisturePct}%.`],
    assumptions: [
      "Comparison uses AgriSphere crop reference profiles (non-ML).",
      `Acreage used: ${acres.toFixed(1)} acres.`,
    ],
    missingData: [
      ...(soilTest ? [] : ["Add a Soil Health Card test to validate soil pH compatibility."]),
      "Local seed availability and regional mandi price forecasts are not live.",
    ],
    confidenceNote: "Simulated planning comparison — verify local variety suitability with an extension officer.",
    inputsUsed: { alternativeCrop: opts.alternativeCrop },
    createdAt: new Date().toISOString(),
  };
}

export function simulateFertilizer(
  ctx: SimContext,
  opts: { doseChangePct: number }
): SimulationOutcome {
  const { farm, soilTest } = ctx;
  const soilEval = interpretSoilTest(soilTest, farm.primaryCrop);
  const delta = opts.doseChangePct;
  const over = delta > 15;
  const under = delta < -20;

  return {
    id: generateId("sim"),
    type: "fertilizer",
    title: "Nutrient Application Simulation",
    titleTe: "ఎరువుల మోతాదు అంచనా",
    farmId: farm.id,
    farmName: farm.name,
    summary: over
      ? `Increasing nutrients by +${delta}% raises input cost and runoff/leaching risk without guaranteed extra yield.`
      : under
      ? `Reducing nutrients by ${delta}% lowers input cost immediately, but may limit vigor if soil fertility is low.`
      : "Staying near soil-tested baseline balances cost, crop uptake, and soil health.",
    summaryTe: over
      ? `ఎరువులు +${delta}% పెంచితే ఖర్చు మరియు మట్టి హాని పెరగవచ్చు.`
      : under
      ? `ఎరువులు ${delta}% తగ్గిస్తే ఖర్చు తగ్గుతుంది కానీ పెరుగుదల ప్రభావితం కావచ్చు.`
      : "సమతుల్య మోతాదు మంచిది.",
    metrics: [
      { label: "Planned Dose Shift", labelTe: "మోతాదు మార్పు", baseline: "100% Baseline", simulated: `${100 + delta}%`, tone: over ? "caution" : under ? "caution" : "good" },
      { label: "Soil Test Status", labelTe: "మట్టి పరీక్ష స్థితి", baseline: soilEval.phStatus, simulated: soilTest ? "Lab/Card available" : "Missing test", tone: soilTest ? "good" : "caution" },
    ],
    consequences: [
      over ? "Excess nitrogen risks lodging, pest attraction, and groundwater leaching." : "Moderate split doses improve plant uptake efficiency.",
      "Never substitute simulation results for a certified Soil Health Card prescription.",
    ],
    consequencesTe: ["మట్టి పరీక్ష ఆధారంగానే ఎరువులు వేయండి."],
    assumptions: ["Relative shift against baseline; does not prescribe exact chemical brand dosages."],
    missingData: soilTest ? [] : ["Physical lab NPK & organic carbon test not yet recorded."],
    confidenceNote: "Educational simulation only — follow official KVK/extension recommendations.",
    inputsUsed: { doseChangePct: delta },
    createdAt: new Date().toISOString(),
  };
}

export function simulateWeatherRisk(
  ctx: SimContext,
  opts: { event: "heavy_rain" | "heatwave" | "dry_spell" }
): SimulationOutcome {
  const { farm, weather } = ctx;
  const baseEt0 = weather?.evapotranspirationMm || 4.2;
  const isRain = opts.event === "heavy_rain";
  const isHeat = opts.event === "heatwave";
  const simEt0 = isHeat ? Number((baseEt0 * 1.45).toFixed(2)) : isRain ? Number((baseEt0 * 0.65).toFixed(2)) : Number((baseEt0 * 1.2).toFixed(2));
  const simRain = isRain ? 65 : isHeat ? 0 : 0;

  return {
    id: generateId("sim"),
    type: "weather",
    title: isRain ? "Heavy Rain Scenario (+65 mm)" : isHeat ? "Heatwave Scenario (+ET₀)" : "10-Day Dry Spell Scenario",
    titleTe: isRain ? "భారీ వర్షం అంచనా" : isHeat ? "వేడి గాలుల అంచనా" : "10 రోజుల వర్షాభావం",
    farmId: farm.id,
    farmName: farm.name,
    summary: isRain
      ? "Heavy rainfall (+65 mm) lowers irrigation demand but increases waterlogging, nutrient runoff, and fungal leaf-spot risk."
      : isHeat
      ? `Heat stress raises crop evaporation demand from ${baseEt0} to ~${simEt0} mm/day, straining ${farm.growthStage ?? "current"} stage plants.`
      : "Extended dry weather increases irrigation reliance and raises moisture stress risk for shallow-rooted crops.",
    summaryTe: isRain
      ? "భారీ వర్షంలో నీరు నిల్వ ఉండకుండా కాలువలను శుభ్రం చేయండి."
      : isHeat
      ? "అధిక వేడి వల్ల ఉదయం పూట నీరు పెట్టడం మంచిది."
      : "వర్షం లేకపోతే తేమను జాగ్రత్తగా పరిశీలించండి.",
    metrics: [
      { label: "Daily Evaporation (ET₀)", labelTe: "ఆవిరి నష్టం (ET₀)", baseline: `${baseEt0} mm/day`, simulated: `${simEt0} mm/day`, tone: isHeat ? "caution" : "neutral" },
      { label: "Simulated Rainfall", labelTe: "అంచనా వర్షం", baseline: "Current forecast", simulated: `${simRain} mm`, tone: isRain ? "caution" : "neutral" },
      { label: "Primary Risk", labelTe: "ప్రధాన ప్రమాదం", baseline: "Routine", simulated: isRain ? "Drainage & disease" : isHeat ? "Wilting & blossom drop" : "Moisture deficit", tone: "caution" },
    ],
    consequences: [
      isRain ? "Delay foliar sprays and top-dress fertilizer until standing water drains." : "Schedule irrigation in cool early-morning windows to preserve root moisture.",
      "Inspect crop closely after extreme weather events and save photos in Crop Health if damage appears.",
    ],
    consequencesTe: [isRain ? "పిచికారీ మరియు ఎరువులు వాయిదా వేయండి." : "ఉదయం వేళల్లో నీరు పెట్టండి."],
    assumptions: ["Illustrative stress scenario overlaid onto current farm crop stage."],
    missingData: ["Field slope, drainage capacity, and wind exposure are not mapped."],
    confidenceNote: "Hypothetical stress-test simulation — not an official weather warning.",
    inputsUsed: { event: opts.event },
    createdAt: new Date().toISOString(),
  };
}

export function simulateSowingDate(
  ctx: SimContext,
  opts: { shiftDays: number }
): SimulationOutcome {
  const { farm } = ctx;
  const spec = getCropLifecycle(farm.primaryCrop);
  const totalDays = spec.stages.reduce((s, st) => s + st.daysTypical, 0);
  const baseSown = farm.sowingDate || "2026-11-01";
  const baseHarvest = farm.expectedHarvestDate || addDaysIso(baseSown, totalDays);
  const simSown = addDaysIso(baseSown, opts.shiftDays);
  const simHarvest = addDaysIso(simSown, totalDays);

  return {
    id: generateId("sim"),
    type: "sowing",
    title: `Sowing Shift (${opts.shiftDays >= 0 ? "+" : ""}${opts.shiftDays} days)`,
    titleTe: `విత్తే తేదీ మార్పు (${opts.shiftDays >= 0 ? "+" : ""}${opts.shiftDays} రోజులు)`,
    farmId: farm.id,
    farmName: farm.name,
    summary: `Shifting sowing by ${opts.shiftDays} days moves expected harvest from ${baseHarvest} to ~${simHarvest} using ${spec.displayName}'s ${totalDays}-day lifecycle.`,
    summaryTe: `కోత తేదీ సుమారు ${simHarvest} కి మారుతుంది.`,
    metrics: [
      { label: "Sowing Date", labelTe: "విత్తిన తేదీ", baseline: baseSown, simulated: simSown, tone: "neutral" },
      { label: "Expected Harvest", labelTe: "అంచనా కోత", baseline: baseHarvest, simulated: simHarvest, tone: "neutral" },
      { label: "Lifecycle Length", labelTe: "మొత్తం రోజులు", baseline: `${totalDays} days`, simulated: `${totalDays} days`, tone: "good" },
    ],
    consequences: [
      opts.shiftDays > 10
        ? "Late sowing may expose flowering or grain filling to hotter terminal temperatures."
        : opts.shiftDays < -10
        ? "Early sowing requires confirming soil moisture and frost/rain safety."
        : "Small shift remains close to typical window; check local weather before sowing.",
    ],
    consequencesTe: ["విత్తే ముందు స్థానిక వాతావరణం మరియు మట్టి తేమను గమనించండి."],
    assumptions: [`Based on typical ${spec.displayName} stage durations (${totalDays} days).`],
    missingData: farm.sowingDate ? [] : ["No actual sowing date recorded on this farm; used reference date 2026-11-01."],
    confidenceNote: "Calendar projection only — cultivar maturity varies by region and climate.",
    inputsUsed: { shiftDays: opts.shiftDays },
    createdAt: new Date().toISOString(),
  };
}

export function simulateFinance(
  ctx: SimContext,
  opts: { costChangePct: number; priceChangePct: number; yieldChangePct: number }
): SimulationOutcome {
  const { farm, ledgerTotals } = ctx;
  const spec = getCropLifecycle(farm.primaryCrop);
  const acres = Math.max(farm.totalAreaAcres, 1);
  const baseExpense = ledgerTotals.expense > 0 ? ledgerTotals.expense : Math.round(acres * 14000);
  const baseRevenue =
    ledgerTotals.income > 0
      ? ledgerTotals.income
      : Math.round(((spec.typicalYieldPerAcreQ[0] + spec.typicalYieldPerAcreQ[1]) / 2) * acres * 4500);
  const baseProfit = baseRevenue - baseExpense;

  const simExpense = Math.round(baseExpense * (1 + opts.costChangePct / 100));
  const simRevenue = Math.round(
    baseRevenue * (1 + opts.priceChangePct / 100) * (1 + opts.yieldChangePct / 100)
  );
  const simProfit = simRevenue - simExpense;
  const diff = simProfit - baseProfit;

  return {
    id: generateId("sim"),
    type: "finance",
    title: "Profit & Loss Stress Simulation",
    titleTe: "లాభ నష్టాల అంచనా",
    farmId: farm.id,
    farmName: farm.name,
    summary: `Under these changes, estimated net balance shifts from ${formatINR(baseProfit)} to ${formatINR(simProfit)} (${diff >= 0 ? "+" : ""}${formatINR(diff)}).`,
    summaryTe: `ఈ మార్పులతో నికర మిగులు సుమారు ${formatINR(simProfit)} గా మారవచ్చు.`,
    metrics: [
      { label: "Total Costs", labelTe: "మొత్తం ఖర్చు", baseline: formatINR(baseExpense), simulated: formatINR(simExpense), tone: simExpense <= baseExpense ? "good" : "caution" },
      { label: "Expected Income", labelTe: "అంచనా ఆదాయం", baseline: formatINR(baseRevenue), simulated: formatINR(simRevenue), tone: simRevenue >= baseRevenue ? "good" : "caution" },
      { label: "Net Profit / Loss", labelTe: "నికర లాభం / నష్టం", baseline: formatINR(baseProfit), simulated: formatINR(simProfit), delta: `${diff >= 0 ? "+" : ""}${formatINR(diff)}`, tone: simProfit >= 0 ? "good" : "caution" },
    ],
    consequences: [
      simProfit < 0
        ? "Simulated scenario results in a loss — consider cost buffers, crop insurance, or staggered selling."
        : "Simulated margin remains positive under these assumptions.",
    ],
    consequencesTe: [simProfit < 0 ? "నష్టం వచ్చే అవకాశం ఉన్నందున ఖర్చులను జాగ్రత్తగా ప్రణాళిక చేయండి." : "లాభం వచ్చే అవకాశం ఉంది."],
    assumptions: [
      ledgerTotals.expense > 0 ? "Baseline uses your recorded Farm Finance ledger." : "Baseline uses an illustrative cost placeholder (no ledger entries recorded yet).",
      "Arithmetic sensitivity calculation — not a guaranteed market forecast.",
    ],
    missingData: [
      "Future mandi auction prices and harvest deductions are unknown.",
    ],
    confidenceNote: "Simulated financial stress-test only — never modifies your real ledger.",
    inputsUsed: { ...opts },
    createdAt: new Date().toISOString(),
  };
}
