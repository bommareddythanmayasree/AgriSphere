"""
AgriSphere Reproducible Yield Baseline Evaluator
------------------------------------------------
Evaluates a simple leak-free seasonal baseline using leave-one-year-out MAE & RMSE
before any gradient-boosted or deep model is promoted into production.
Run directly with:  python ml/yield_baseline.py
"""

from math import sqrt
from typing import List, Tuple


def mae(y_true: List[float], y_pred: List[float]) -> float:
    return sum(abs(a - b) for a, b in zip(y_true, y_pred)) / max(len(y_true), 1)


def rmse(y_true: List[float], y_pred: List[float]) -> float:
    return sqrt(sum((a - b) ** 2 for a, b in zip(y_true, y_pred)) / max(len(y_true), 1))


def evaluate_leave_one_year_out(records: List[Tuple[int, float]]) -> dict:
    """records: list of (year, yield_quintals_per_acre)."""
    years = sorted(set(y for y, _ in records))
    actuals, preds = [], []
    for holdout in years:
        train_vals = [v for y, v in records if y != holdout]
        test_vals = [v for y, v in records if y == holdout]
        if not train_vals or not test_vals:
            continue
        mean_pred = sum(train_vals) / len(train_vals)
        for v in test_vals:
            actuals.append(v)
            preds.append(mean_pred)
    return {
        "n_samples": len(actuals),
        "mae_q_per_acre": round(mae(actuals, preds), 3),
        "rmse_q_per_acre": round(rmse(actuals, preds), 3),
        "note": "Baseline illustrative check only — NOT a validated regional model.",
    }


if __name__ == "__main__":
    sample_wheat_series = [
        (2020, 16.2),
        (2021, 17.0),
        (2022, 16.8),
        (2023, 17.5),
        (2024, 18.1),
    ]
    print(evaluate_leave_one_year_out(sample_wheat_series))
