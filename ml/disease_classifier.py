"""
AgriSphere Multi-Model Crop Leaf Disease Classifier (CLI Wrapper)
------------------------------------------------------------------
Reuses the exact multi-model registry, loader, verifier, and inference
logic from `ml/disease_worker.py`.

Usage:
  python ml/disease_classifier.py <image_path> [model_id] [crop_id]
"""

import json
import os
import sys
from pathlib import Path

from disease_worker import (
    DEFAULT_MODEL_ID,
    MultiModelDiseaseManager,
    parse_init_error,
)

MODEL_ID = DEFAULT_MODEL_ID
SUPPORTED_CLASSES = [
    "Corn___Common_Rust",
    "Corn___Gray_Leaf_Spot",
    "Corn___Healthy",
    "Invalid",
    "Potato___Early_Blight",
    "Potato___Healthy",
    "Potato___Late_Blight",
    "Rice___Brown_Spot",
    "Rice___Healthy",
    "Rice___Leaf_Blast",
    "Wheat___Brown_Rust",
    "Wheat___Healthy",
    "Wheat___Yellow_Rust",
]


def main() -> None:
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Image path required.", "errorCode": "invalid_image"}))
        sys.exit(1)

    img_path = Path(sys.argv[1])
    if not img_path.exists():
        print(json.dumps({"error": "Image file not found.", "errorCode": "invalid_image"}))
        sys.exit(1)

    model_id = sys.argv[2] if len(sys.argv) >= 3 else os.environ.get("DISEASE_MODEL_ID", DEFAULT_MODEL_ID)
    crop_id = sys.argv[3] if len(sys.argv) >= 4 else ""

    manager = MultiModelDiseaseManager()
    try:
        result = manager.predict(str(img_path), model_id, crop_id=crop_id)
        print(json.dumps(result, ensure_ascii=False))
        if not result.get("ok"):
            sys.exit(2)
    except Exception as exc:
        code, message = parse_init_error(exc)
        print(
            json.dumps(
                {
                    "ok": False,
                    "modelConnected": False,
                    "status": code,
                    "errorCode": code,
                    "error": message,
                },
                ensure_ascii=False,
            )
        )
        sys.exit(2)


if __name__ == "__main__":
    main()
