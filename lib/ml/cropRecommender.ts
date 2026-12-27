import modelJson from "@/ml/artifacts/crop_recommender.json";
import statsJson from "@/ml/artifacts/crop_feature_stats.json";
import metricsJson from "@/ml/artifacts/crop_metrics.json";

export interface CropFeatures {
  N: number;
  P: number;
  K: number;
  temperature: number;
  humidity: number;
  ph: number;
  rainfall: number;
}

export interface FeatureRange {
  min: number;
  median: number;
  max: number;
}

export type CropIdealRanges = Partial<Record<keyof CropFeatures, FeatureRange>>;

export interface CropRecommendationResultItem {
  crop: string;
  scorePct: number;
  reasons: string[];
  idealRanges: CropIdealRanges;
}

export interface CropPredictionOutput {
  model: string;
  dataset: string;
  offlineMetrics: {
    cv5FoldAccuracy: number | null;
    testTop1: number | null;
    testTop3: number | null;
    testMacroF1: number | null;
  };
  inputsUsed: CropFeatures;
  recommendations: CropRecommendationResultItem[];
}

type PureLeaf = number;
type MixedLeaf = [number, number][];
type InternalNode = [number, number, TreeNode, TreeNode];
type TreeNode = PureLeaf | MixedLeaf | InternalNode;

interface ExportedForestModel {
  features: (keyof CropFeatures)[];
  classes: string[];
  numTrees: number;
  trees: TreeNode[];
}

const model = modelJson as unknown as ExportedForestModel;
const stats = statsJson as Record<string, CropIdealRanges>;
const metrics = metricsJson as {
  model?: string;
  dataset?: string;
  cv_5fold_accuracy_mean?: number;
  test_top1_accuracy?: number;
  test_top3_accuracy?: number;
  test_macro_f1?: number;
};

function buildReasons(crop: string, inp: CropFeatures): string[] {
  const cropStats = stats[crop] ?? {};
  const reasons: string[] = [];
  const checks: { key: keyof CropFeatures; unit: string; label: string }[] = [
    { key: "temperature", unit: "°C", label: "Temperature" },
    { key: "humidity", unit: "%", label: "Humidity" },
    { key: "ph", unit: "", label: "Soil pH" },
    { key: "rainfall", unit: " mm", label: "Rainfall" },
    { key: "N", unit: "", label: "Nitrogen (N)" },
  ];

  for (const { key, unit, label } of checks) {
    const b = cropStats[key];
    const val = inp[key];
    if (!b || !Number.isFinite(val)) continue;
    if (val >= b.min && val <= b.max) {
      reasons.push(`${label} (${val}${unit}) fits typical range (${b.min}–${b.max}${unit}).`);
    } else if (val < b.min) {
      reasons.push(`${label} (${val}${unit}) is below typical range (${b.min}–${b.max}${unit}).`);
    } else {
      reasons.push(`${label} (${val}${unit}) is above typical range (${b.min}–${b.max}${unit}).`);
    }
  }

  return reasons.slice(0, 3);
}

function accumulateTreeVote(node: TreeNode, row: number[], proba: Float64Array): void {
  let curr: TreeNode = node;
  while (Array.isArray(curr)) {
    if (Array.isArray(curr[0])) {
      for (const [clsIdx, prob] of curr as MixedLeaf) {
        proba[clsIdx] += prob;
      }
      return;
    }
    const [featIdx, threshold, left, right] = curr as InternalNode;
    curr = row[featIdx] <= threshold ? left : right;
  }
  proba[curr] += 1;
}

/**
 * Pure TypeScript / Node.js inference for the exported 200-tree scikit-learn
 * RandomForestClassifier (ml/artifacts/crop_recommender.json).
 * Produces probabilities matching sklearn predict_proba (~1e-8 parity) with zero
 * Python runtime or child_process dependency so hosted serverless deploys work.
 */
export function predictTopCrops(input: CropFeatures, topK = 3): CropPredictionOutput {
  const numClasses = model.classes.length;
  const row = model.features.map((f) => Number(input[f]));
  const proba = new Float64Array(numClasses);

  for (let i = 0; i < model.trees.length; i++) {
    accumulateTreeVote(model.trees[i], row, proba);
  }

  const numTrees = model.numTrees || model.trees.length;
  const ranked: { idx: number; prob: number }[] = [];
  for (let i = 0; i < numClasses; i++) {
    ranked.push({ idx: i, prob: proba[i] / numTrees });
  }
  ranked.sort((a, b) => b.prob - a.prob);

  const recommendations: CropRecommendationResultItem[] = ranked
    .slice(0, Math.max(1, topK))
    .map(({ idx, prob }) => {
      const crop = String(model.classes[idx]);
      return {
        crop,
        scorePct: Math.round(prob * 1000) / 10,
        reasons: buildReasons(crop, input),
        idealRanges: stats[crop] ?? {},
      };
    });

  return {
    model: metrics.model ?? "RandomForestClassifier (scikit-learn)",
    dataset: metrics.dataset ?? "22-crop recommendation dataset",
    offlineMetrics: {
      cv5FoldAccuracy: metrics.cv_5fold_accuracy_mean ?? null,
      testTop1: metrics.test_top1_accuracy ?? null,
      testTop3: metrics.test_top3_accuracy ?? null,
      testMacroF1: metrics.test_macro_f1 ?? null,
    },
    inputsUsed: { ...input },
    recommendations,
  };
}
