"""
AgriSphere Crop Recommendation Inference Script
Reads JSON from stdin: { N, P, K, temperature, humidity, ph, rainfall }
Never fabricates missing soil NPK values — fails cleanly if required features are missing.
"""

import json
import sys
from pathlib import Path
import joblib
import numpy as np

ARTIFACT_DIR = Path(__file__).parent / "artifacts"
MODEL_PATH = ARTIFACT_DIR / "crop_recommender.joblib"
STATS_PATH = ARTIFACT_DIR / "crop_feature_stats.json"
METRICS_PATH = ARTIFACT_DIR / "crop_metrics.json"


def build_reasons(crop: str, inp: dict, stats: dict) -> list[str]:
    crop_stats = stats.get(crop, {})
    reasons = []
    checks = [
        ("temperature", "°C", "Temperature"),
        ("humidity", "%", "Humidity"),
        ("ph", "", "Soil pH"),
        ("rainfall", " mm", "Rainfall"),
        ("N", "", "Nitrogen (N)"),
    ]
    for key, unit, label in checks:
        b = crop_stats.get(key)
        val = inp.get(key)
        if not b or val is None:
            continue
        if b["min"] <= val <= b["max"]:
            reasons.append(f"{label} ({val}{unit}) fits typical range ({b['min']}–{b['max']}{unit}).")
        elif val < b["min"]:
            reasons.append(f"{label} ({val}{unit}) is below typical range ({b['min']}–{b['max']}{unit}).")
        else:
            reasons.append(f"{label} ({val}{unit}) is above typical range ({b['min']}–{b['max']}{unit}).")
    return reasons[:3]


def main():
    raw = sys.stdin.read().strip()
    if not raw:
        print(json.dumps({"error": "Empty input JSON."}))
        sys.exit(1)

    payload = json.loads(raw)
    bundle = joblib.load(MODEL_PATH)
    model = bundle["model"]
    features = bundle["features"]
    classes = bundle["classes"]

    missing = [f for f in features if payload.get(f) is None or payload.get(f) == ""]
    if missing:
        print(json.dumps({"error": "Missing required soil/weather inputs", "missing": missing}))
        sys.exit(2)

    import warnings
    warnings.filterwarnings("ignore", category=UserWarning)
    row = [[float(payload[f]) for f in features]]
    proba = model.predict_proba(row)[0]
    top_idx = np.argsort(proba)[::-1][:3]

    stats = json.loads(STATS_PATH.read_text(encoding="utf-8")) if STATS_PATH.exists() else {}
    metrics = json.loads(METRICS_PATH.read_text(encoding="utf-8")) if METRICS_PATH.exists() else {}

    inp_map = {f: float(payload[f]) for f in features}
    recommendations = []
    for idx in top_idx:
        crop = str(classes[idx])
        prob = round(float(proba[idx]) * 100, 1)
        recommendations.append({
            "crop": crop,
            "scorePct": prob,
            "reasons": build_reasons(crop, inp_map, stats),
            "idealRanges": stats.get(crop, {}),
        })

    out = {
        "model": metrics.get("model", "RandomForestClassifier"),
        "dataset": metrics.get("dataset", "22-crop recommendation dataset"),
        "offlineMetrics": {
            "cv5FoldAccuracy": metrics.get("cv_5fold_accuracy_mean"),
            "testTop1": metrics.get("test_top1_accuracy"),
            "testTop3": metrics.get("test_top3_accuracy"),
            "testMacroF1": metrics.get("test_macro_f1"),
        },
        "inputsUsed": inp_map,
        "recommendations": recommendations,
    }
    print(json.dumps(out))


if __name__ == "__main__":
    main()
