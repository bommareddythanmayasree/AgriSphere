"""
AgriSphere Crop Recommendation Trainer (Reproducible, Open-Source)
------------------------------------------------------------------
Trains a scikit-learn RandomForestClassifier on the 22-crop dataset
(ml/data/crop_recommendation.csv: N, P, K, temperature, humidity, ph, rainfall).

Evaluation:
- Stratified 80/20 train/test split (random_state=42)
- 5-fold Stratified cross-validation accuracy
- Held-out Top-1 accuracy, Top-3 accuracy, Macro F1
- Per-crop feature statistics saved for understandable farmer explanations

IMPORTANT LIMITATION:
The public 2,200-row Kaggle/Harvestify crop dataset is compact and augmented
from idealized crop-climate ranges. Real-world recommendations must always
be cross-checked against local soil tests, water availability, and extension advice.
"""

import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split

DATA_PATH = Path(__file__).parent / "data" / "crop_recommendation.csv"
ARTIFACT_DIR = Path(__file__).parent / "artifacts"
MODEL_PATH = ARTIFACT_DIR / "crop_recommender.joblib"
METRICS_PATH = ARTIFACT_DIR / "crop_metrics.json"
STATS_PATH = ARTIFACT_DIR / "crop_feature_stats.json"

FEATURES = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]


def top_k_accuracy(y_true, proba, classes, k=3):
    class_idx = {c: i for i, c in enumerate(classes)}
    hits = 0
    for truth, row in zip(y_true, proba):
        top_idx = np.argsort(row)[::-1][:k]
        if class_idx[truth] in top_idx:
            hits += 1
    return hits / len(y_true)


def main():
    if not DATA_PATH.exists():
        raise FileNotFoundError(f"Missing dataset: {DATA_PATH}")

    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    df = pd.read_csv(DATA_PATH)
    df = df.dropna(subset=FEATURES + ["label"])

    X = df[FEATURES].astype(float)
    y = df["label"].astype(str).str.strip().str.lower()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    model = RandomForestClassifier(
        n_estimators=200,
        max_depth=14,
        min_samples_leaf=2,
        random_state=42,
        n_jobs=-1,
    )

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    cv_scores = cross_val_score(model, X_train, y_train, cv=cv, scoring="accuracy")

    model.fit(X_train, y_train)
    y_pred = model.predict(X_test)
    proba = model.predict_proba(X_test)

    top1 = accuracy_score(y_test, y_pred)
    top3 = top_k_accuracy(y_test, proba, model.classes_, k=3)
    macro_f1 = f1_score(y_test, y_pred, average="macro")

    # Save per-crop feature medians and p10-p90 bounds for human-readable explanations
    stats = {}
    for crop, grp in df.groupby(y):
        stats[crop] = {
            f: {
                "min": round(float(grp[f].quantile(0.10)), 1),
                "median": round(float(grp[f].median()), 1),
                "max": round(float(grp[f].quantile(0.90)), 1),
            }
            for f in FEATURES
        }

    joblib.dump({"model": model, "features": FEATURES, "classes": list(model.classes_)}, MODEL_PATH)

    metrics = {
        "model": "RandomForestClassifier (scikit-learn)",
        "dataset": "Public 22-crop recommendation dataset (Harvestify / Kaggle schema)",
        "rows_total": int(len(df)),
        "rows_train": int(len(X_train)),
        "rows_test": int(len(X_test)),
        "num_crops": int(y.nunique()),
        "features": FEATURES,
        "cv_5fold_accuracy_mean": round(float(cv_scores.mean()), 4),
        "cv_5fold_accuracy_std": round(float(cv_scores.std()), 4),
        "test_top1_accuracy": round(float(top1), 4),
        "test_top3_accuracy": round(float(top3), 4),
        "test_macro_f1": round(float(macro_f1), 4),
        "limitations": [
            "Compact idealized 2,200-row dataset; high offline accuracy does NOT guarantee real-world field yield.",
            "Assumes soil NPK (mg/kg or relative index), seasonal rainfall (mm), temperature (°C), humidity (%), and pH are measured — never invented.",
            "Does not account for local market demand, seed availability, or irrigation reliability.",
        ],
    }

    METRICS_PATH.write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    STATS_PATH.write_text(json.dumps(stats, indent=2), encoding="utf-8")
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
