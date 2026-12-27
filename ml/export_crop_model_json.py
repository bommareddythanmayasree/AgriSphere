"""
Exports the trained scikit-learn RandomForestClassifier from
ml/artifacts/crop_recommender.joblib into a compact, pure-JSON format
(ml/artifacts/crop_recommender.json) so Next.js / Node.js serverless
deployments (Vercel, Netlify, Docker, etc.) can run exact real-time
RandomForest inference with ZERO Python runtime dependency.
"""

import json
from pathlib import Path
import joblib
import numpy as np

ARTIFACT_DIR = Path(__file__).parent / "artifacts"
MODEL_PATH = ARTIFACT_DIR / "crop_recommender.joblib"
OUT_PATH = ARTIFACT_DIR / "crop_recommender.json"


def export_node(tree, node_id: int):
    left = int(tree.children_left[node_id])
    right = int(tree.children_right[node_id])
    if left == -1 and right == -1:
        counts = tree.value[node_id][0]
        total = float(counts.sum())
        if total <= 0:
            return 0
        probs = counts / total
        nonzero = [(int(i), round(float(p), 6)) for i, p in enumerate(probs) if p > 0]
        if len(nonzero) == 1:
            return nonzero[0][0]
        return [[c, p] for c, p in nonzero]

    feature_idx = int(tree.feature[node_id])
    threshold = float(tree.threshold[node_id])
    return [
        feature_idx,
        threshold,
        export_node(tree, left),
        export_node(tree, right),
    ]


def eval_node(node, row, num_classes):
    while isinstance(node, list):
        if isinstance(node[0], list):
            out = np.zeros(num_classes, dtype=np.float64)
            for cls_idx, prob in node:
                out[cls_idx] = prob
            return out
        feat_idx, thr, left, right = node
        node = left if row[feat_idx] <= thr else right
    out = np.zeros(num_classes, dtype=np.float64)
    out[node] = 1.0
    return out


def main():
    bundle = joblib.load(MODEL_PATH)
    model = bundle["model"]
    features = list(bundle["features"])
    classes = [str(c) for c in bundle["classes"]]
    num_classes = len(classes)

    trees = [export_node(est.tree_, 0) for est in model.estimators_]

    payload = {
        "features": features,
        "classes": classes,
        "numTrees": len(trees),
        "trees": trees,
    }

    # Verify exact parity with scikit-learn predict_proba on synthetic + edge inputs
    test_rows = [
        [90, 42, 43, 20.87, 82.0, 6.5, 202.9],
        [117, 46, 19, 24.0, 80.0, 6.8, 80.2],
        [24, 136, 200, 22.6, 92.4, 5.9, 113.0],
        [40, 67, 19, 29.7, 65.0, 7.2, 68.3],
        [100, 18, 50, 28.9, 92.1, 6.4, 24.7],
        [0, 0, 0, 10, 10, 4.0, 5.0],
        [140, 145, 205, 43, 99, 9.0, 298],
        [60, 50, 30, 25, 70, 6.5, 100],
    ]
    max_diff = 0.0
    for row in test_rows:
        sk_proba = model.predict_proba([row])[0]
        js_proba = np.zeros(num_classes, dtype=np.float64)
        for t in trees:
            js_proba += eval_node(t, row, num_classes)
        js_proba /= len(trees)
        diff = float(np.max(np.abs(sk_proba - js_proba)))
        max_diff = max(max_diff, diff)
        assert diff < 1e-4, f"Parity mismatch ({diff}) for row {row}"

    raw = json.dumps(payload, separators=(",", ":"))
    OUT_PATH.write_text(raw, encoding="utf-8")
    print(
        f"Exported {len(trees)} trees ({num_classes} classes, {len(features)} features) "
        f"to {OUT_PATH} ({len(raw):,} bytes). Max parity diff vs scikit-learn: {max_diff:.2e}"
    )


if __name__ == "__main__":
    main()
