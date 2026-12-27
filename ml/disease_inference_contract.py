"""
AgriSphere Plant Disease Inference Contract (Phase-ready Python Interface)
---------------------------------------------------------------------------
Do NOT claim unvalidated models are production-ready.
When deploying a validated PyTorch / ONNX checkpoint trained on field-collected,
regionally diverse datasets (e.g., licensed subsets of PlantDoc / PlantVillage
augmented with real field lighting), serve this contract via FastAPI and set
`PLANT_DISEASE_MODEL_URL` in Next.js environment variables.
"""

from dataclasses import dataclass, asdict
from typing import List, Optional


@dataclass
class PathologyPrediction:
    label: str
    confidence: float  # Calibrated softmax / temperature-scaled probability [0, 1]
    severity_band: str  # "low" | "moderate" | "high" | "uncertain"
    model_version: str
    uncertainty_note: str


@dataclass
class InferenceResponse:
    model_connected: bool
    predictions: List[PathologyPrediction]
    requires_expert_review: bool
    recommended_steps: List[str]
    disclaimer: str


def build_unconnected_response(crop_name: Optional[str] = None) -> dict:
    crop_label = crop_name or "crop"
    return asdict(
        InferenceResponse(
            model_connected=False,
            predictions=[],
            requires_expert_review=True,
            recommended_steps=[
                f"Capture a sharp daylight photo of one affected {crop_label} leaf and one whole plant.",
                "Inspect leaf undersides for pests, eggs, or powdery residue.",
                "Share with a local extension officer before applying chemical pesticides.",
            ],
            disclaimer=(
                "No validated plant pathology checkpoint is loaded. "
                "AgriSphere refuses to fabricate disease labels or confidence scores."
            ),
        )
    )


if __name__ == "__main__":
    import json
    print(json.dumps(build_unconnected_response("cotton"), indent=2))
