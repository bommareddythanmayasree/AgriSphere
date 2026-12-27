"""
AgriSphere Multi-Model Persistent Crop Leaf Disease Worker
-----------------------------------------------------------
Reads `data/disease-model-registry.json` as the single source of truth.
Supports BOTH:
  - `transformers_vit` (ViTForImageClassification + ViTImageProcessor)
  - `timm_convnext`    (timm ConvNeXt-Small + safetensors + config.json label_names)

Key properties:
  - Lazy per-model downloading into persistent `ml/hf_cache/hub` (zero bulk upfront download).
  - Local-first cache lookup (`local_files_only=True`) so restarts never re-download.
  - Bounded in-memory LRU cache (`DISEASE_MAX_LOADED_MODELS`, default 2) to protect RAM.
  - Single-process reuse across uploads (eliminates ~32–48s cold Python/PyTorch import penalty).
  - Corrupt/incomplete download cleanup and strict Pillow image verification.
  - Never returns chemical pesticide prescriptions or claims unverified field accuracy.

Protocol: JSON-lines over stdin/stdout prefixed with `__AGRI_JSON__:`.
Commands:
  {"id": 1, "cmd": "health"}
  {"id": 2, "cmd": "predict", "imagePath": "...", "modelId": "...", "cropId": "...", "cropName": "..."}
  {"id": 3, "cmd": "shutdown"}
"""

from collections import OrderedDict
import json
import os
import shutil
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

PROTOCOL_PREFIX = "__AGRI_JSON__:"
ROOT_DIR = Path(__file__).resolve().parent.parent
REGISTRY_PATH = ROOT_DIR / "data" / "disease-model-registry.json"
DEFAULT_MODEL_ID = "wambugu71/crop_leaf_diseases_vit"
LOCAL_CACHE_DEFAULT = Path(__file__).resolve().parent / "hf_cache"
MAX_IMAGE_PIXELS = 40_000_000
MAX_LOADED_MODELS = max(1, int(os.environ.get("DISEASE_MAX_LOADED_MODELS", "2") or "2"))

SAFE_NEXT_STEPS: Dict[str, Dict[str, List[str]]] = {
    "healthy": {
        "en": [
            "Continue regular morning field checks to spot early leaf changes.",
            "Keep spacing and irrigation balanced so leaves do not stay wet overnight.",
            "If spots, curling, or pests appear later, take a sharp daylight photo of both leaf sides.",
        ],
        "te": [
            "ఆకుల మార్పులను త్వరగా గుర్తించడానికి రోజూ ఉదయం పొలాన్ని పరిశీలించండి.",
            "ఆకులపై రాత్రంతా తడి ఉండకుండా నీటిపారుదల సమతుల్యంగా ఉంచండి.",
            "తర్వాత మచ్చలు లేదా పురుగులు కనిపిస్తే పగటి వెలుతురులో ఫోటో తీయండి.",
        ],
    },
    "rust": {
        "en": [
            "Check if raised orange, yellow, or brown powdery pustules rub off on your finger.",
            "Mark affected patches and avoid walking through wet foliage to limit spread.",
            "Confirm rust type and resistant varieties with your local KVK or agriculture officer before spraying.",
            "Do NOT apply chemical fungicides based only on a phone photo.",
        ],
        "te": [
            "ఆకులపై నారింజ, పసుపు లేదా గోధుమ పొడి మచ్చలు వేలికి అంటుకుంటున్నాయో చూడండి.",
            "ప్రభావిత భాగాన్ని గుర్తించి తడిగా ఉన్న మొక్కల మధ్య నడవడం తగ్గించండి.",
            "పిచికారీ చేసే ముందు స్థానిక KVK లేదా వ్యవసాయ అధికారిని సంప్రదించండి.",
            "ఫోన్ ఫోటో ఆధారంగా మాత్రమే రసాయన మందులు వాడకండి.",
        ],
    },
    "viral": {
        "en": [
            "Check leaf undersides for sap-sucking vectors (whiteflies, aphids, thrips, or hoppers).",
            "Isolate or carefully note severely stunted/mosaic plants — chemical fungicides do NOT cure viruses.",
            "Consult your local agriculture officer / KVK immediately for vector management guidance.",
        ],
        "te": [
            "ఆకుల కింద తెల్లదోమ, పేనుబంక లేదా తామరపురుగులు ఉన్నాయో పరిశీలించండి.",
            "తీవ్రంగా ముడుచుకున్న మొక్కలను గుర్తించండి — వైరస్‌కు శిలీంధ్ర నాశినులు పనిచేయవు.",
            "తక్షణ మార్గదర్శకత్వం కోసం స్థానిక KVK లేదా వ్యవసాయ అధికారిని సంప్రదించండి.",
        ],
    },
    "pest": {
        "en": [
            "Inspect the underside of leaves, whorls, stems, and buds for live insects, eggs, or frass.",
            "Check several plants across the field (not just one edge) to judge whether damage is spreading.",
            "Consult your local extension officer / KVK before choosing any pest-control product.",
            "Do NOT spray chemical insecticides based solely on a phone photo.",
        ],
        "te": [
            "ఆకుల కింద, మొవ్వుల్లో మరియు కాండం వద్ద పురుగులు లేదా గుడ్లు ఉన్నాయో చూడండి.",
            "ఒక మూలే కాకుండా పొలంలో పలు మొక్కలను పరిశీలించండి.",
            "నివారణ మందులు ఎంచుకునే ముందు స్థానిక వ్యవసాయ అధికారి / KVK ను సంప్రదించండి.",
            "ఫోన్ ఫోటో ఆధారంగా మాత్రమే పురుగుమందులు పిచికారీ చేయకండి.",
        ],
    },
    "fungal_or_bacterial": {
        "en": [
            "Inspect nearby plants and lower canopy to check whether lesions are spreading.",
            "Capture a clear daylight photo of both leaf surfaces and share it with your local KVK or agriculture officer.",
            "Avoid late-evening overhead irrigation so foliage dries faster.",
            "Do NOT apply chemical fungicides or bactericides based only on a phone photo.",
        ],
        "te": [
            "దగ్గరలోని మొక్కలు మరియు కింది ఆకులపై ఇదే మచ్చలు వ్యాపిస్తున్నాయో పరిశీలించండి.",
            "ఆకు రెండు వైపుల ఫోటోను స్థానిక KVK లేదా వ్యవసాయ అధికారికి చూపించండి.",
            "ఆకులు త్వరగా ఆరేలా సాయంత్రం పైనుంచి నీరు చల్లడం తగ్గించండి.",
            "ఫోన్ ఫోటో ఆధారంగా మాత్రమే రసాయన మందులు వాడకండి.",
        ],
    },
    "invalid": {
        "en": [
            "Retake the photo in natural daylight with one affected leaf filling most of the frame.",
            "Hold the camera steady and avoid shadows, soil-only shots, or blurry zoom.",
            "Confirm that the selected crop matches the actual leaf shown in the photo.",
        ],
        "te": [
            "సహజ పగటి వెలుతురులో ఒక ఆకు స్పష్టంగా కనిపించేలా మళ్లీ ఫోటో తీయండి.",
            "నీడలు, నేల లేదా మసక ఫోటోలను నివారించండి.",
            "ఎంచుకున్న పంట మరియు ఫోటోలోని ఆకు ఒకటేనని నిర్ధారించుకోండి.",
        ],
    },
    "uncertain": {
        "en": [
            "The model score is uncertain — do NOT use this result to choose a treatment.",
            "Retake a sharp daylight photo of one leaf against a plain background.",
            "Confirm the selected crop matches your plant, then consult your local KVK or agronomist.",
        ],
        "te": [
            "మోడల్ స్కోరు అనిశ్చితంగా ఉంది — దీని ఆధారంగా మందులు వాడకండి.",
            "సాదా నేపథ్యంలో ఒక ఆకు స్పష్టమైన పగటి ఫోటో మళ్లీ తీయండి.",
            "ఎంచుకున్న పంట సరైనదని సరిచూసుకుని KVK నిపుణులను సంప్రదించండి.",
        ],
    },
    "crop_mismatch": {
        "en": [
            "The photo looks more like a different crop than the one you selected.",
            "Change the selected crop to match your leaf photo and re-analyze, or upload a clearer photo.",
            "Do NOT rely on this match for treatment decisions.",
        ],
        "te": [
            "మీరు ఎంచుకున్న పంట కంటే ఈ ఫోటో వేరే పంట ఆకులా కనిపిస్తోంది.",
            "సరైన పంటను ఎంచుకుని మళ్లీ పరిశీలించండి లేదా స్పష్టమైన ఫోటో అప్‌లోడ్ చేయండి.",
            "దీని ఆధారంగా ఎటువంటి మందులు వాడకండి.",
        ],
    },
}


def emit(payload: Dict[str, Any]) -> None:
    sys.stdout.write(PROTOCOL_PREFIX + json.dumps(payload, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def emit_status(stage: str, **extra: Any) -> None:
    emit({"event": "status", "stage": stage, **extra})


def format_label(raw: str) -> str:
    return raw.replace("___", " — ").replace("_", " ").strip()


def load_registry() -> Dict[str, Any]:
    if not REGISTRY_PATH.exists():
        return {"models": {}, "crops": []}
    return json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))


def get_cache_dir() -> Path:
    raw = os.environ.get("DISEASE_CACHE_DIR", "").strip()
    return Path(raw).resolve() if raw else LOCAL_CACHE_DEFAULT.resolve()


def is_offline_forced() -> bool:
    return os.environ.get("DISEASE_HF_OFFLINE", "").strip().lower() in ("1", "true", "yes")


def configure_env(cache_dir: Path) -> None:
    cache_dir.mkdir(parents=True, exist_ok=True)
    (cache_dir / "hub").mkdir(parents=True, exist_ok=True)
    os.environ["HF_HOME"] = str(cache_dir)
    os.environ["HUGGINGFACE_HUB_CACHE"] = str(cache_dir / "hub")
    os.environ["HF_HUB_DISABLE_PROGRESS_BARS"] = "1"
    os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
    os.environ["TRANSFORMERS_VERBOSITY"] = "error"
    os.environ["TOKENIZERS_PARALLELISM"] = "false"


def cleanup_incomplete_files(cache_dir: Path) -> int:
    removed = 0
    if not cache_dir.exists():
        return 0
    for incomplete in cache_dir.rglob("*.incomplete"):
        try:
            incomplete.unlink()
            removed += 1
        except OSError:
            pass
    return removed


def verify_snapshot_dir(snapshot_dir: Path, required_files: List[str], min_weight_bytes: int, runtime: str) -> Tuple[bool, str]:
    for filename in required_files:
        target = snapshot_dir / filename
        if not target.exists():
            return False, f"Missing required model file: {filename}"
        size = target.stat().st_size
        if filename.endswith((".safetensors", ".bin")) and size < min_weight_bytes:
            return False, f"Model weights file appears incomplete or corrupted ({size} bytes)."
        if size == 0:
            return False, f"Required model file is empty: {filename}"

    try:
        cfg = json.loads((snapshot_dir / "config.json").read_text(encoding="utf-8"))
        if runtime == "timm_convnext":
            names = cfg.get("label_names")
            if not isinstance(names, list) or len(names) == 0:
                return False, "config.json is missing valid label_names list."
        else:
            id2label = cfg.get("id2label")
            if not isinstance(id2label, dict) or len(id2label) == 0:
                return False, "config.json is missing valid id2label mapping."
    except Exception as exc:
        return False, f"config.json is unreadable or corrupted: {exc}"

    return True, "ok"


def get_next_steps(raw_label: str, is_out_of_domain: bool, is_uncertain: bool, crop_mismatch: bool) -> Dict[str, List[str]]:
    if crop_mismatch:
        return SAFE_NEXT_STEPS["crop_mismatch"]
    if is_out_of_domain:
        return SAFE_NEXT_STEPS["invalid"]
    if is_uncertain:
        return SAFE_NEXT_STEPS["uncertain"]
    low = raw_label.lower()
    if "healthy" in low:
        return SAFE_NEXT_STEPS["healthy"]
    if "rust" in low:
        return SAFE_NEXT_STEPS["rust"]
    if any(k in low for k in ("virus", "mosaic", "curl", "tungro", "ringspot", "bunchy top")):
        return SAFE_NEXT_STEPS["viral"]
    if any(k in low for k in ("armyworm", "mite", "aphid", "weevil", "beetle", "cricket", "termite", "borer", "mealybug", "caterpillar", "hopper", "jassid", "miner", "midge", "pest", "grasshopper", "cutworm", "hispa", "dead heart")):
        return SAFE_NEXT_STEPS["pest"]
    return SAFE_NEXT_STEPS["fungal_or_bacterial"]


def build_confidence_explanation(conf_pct: float, is_out_of_domain: bool, is_uncertain: bool, crop_mismatch: bool, num_classes: int) -> Tuple[str, str]:
    if crop_mismatch:
        return (
            f"This photo scored {conf_pct}% for a DIFFERENT crop class than the crop you selected. Please verify your crop selection.",
            f"మీరు ఎంచుకున్న పంట కంటే వేరే పంట ఆకుతో ఈ ఫోటో {conf_pct}% పోలి ఉంది. దయచేసి పంట ఎంపికను సరిచూసుకోండి.",
        )
    if is_out_of_domain:
        return (
            f"The model scored {conf_pct}% and rejected this photo as Invalid or too low-confidence for this crop.",
            f"ఈ ఫోటో ఈ పంటకు సరిపోనట్లు ({conf_pct}%) మోడల్ గుర్తించింది.",
        )
    if is_uncertain:
        return (
            f"{conf_pct}% similarity score indicates uncertainty across the {num_classes} classes. Do not treat this as a reliable match.",
            f"{conf_pct}% స్కోరు అనిశ్చితమైన ఫలితాన్ని సూచిస్తుంది. దీన్ని ఖచ్చితమైన నిర్ధారణగా భావించకండి.",
        )
    return (
        f"{conf_pct}% is a relative visual similarity score across the model's {num_classes} trained classes — NOT the probability that a lab diagnosis is correct.",
        f"{conf_pct}% అనేది ఈ మోడల్‌లోని {num_classes} శిక్షణ వర్గాలలో దృశ్య సారూప్యత స్కోరు మాత్రమే — ఇది ల్యాబ్ నిర్ధారణ సంభావ్యత కాదు.",
    )


class LoadedModelBundle:
    def __init__(
        self,
        model_id: str,
        runtime: str,
        spec: Dict[str, Any],
        model: Any,
        processor: Any,
        labels: List[str],
        cache_hit: bool,
        download_ms: int,
        load_ms: int,
        weights_bytes: int,
        device: str,
        input_size: int,
        mean: List[float],
        std: List[float],
    ) -> None:
        self.model_id = model_id
        self.runtime = runtime
        self.spec = spec
        self.model = model
        self.processor = processor
        self.labels = labels
        self.cache_hit = cache_hit
        self.download_ms = download_ms
        self.load_ms = load_ms
        self.weights_bytes = weights_bytes
        self.device = device
        self.input_size = input_size
        self.mean = mean
        self.std = std


class MultiModelDiseaseManager:
    def __init__(self) -> None:
        self.registry = load_registry()
        self.models_spec: Dict[str, Dict[str, Any]] = self.registry.get("models", {})
        self.crops_by_id: Dict[str, Dict[str, Any]] = {
            c["cropId"]: c for c in self.registry.get("crops", [])
        }
        self.cache_dir = get_cache_dir()
        self.libs_ready = False
        self.import_ms = 0
        self.device = "cpu"
        self.Image = None
        self.UnidentifiedImageError = None
        self.torch = None
        self.np = None
        self.snapshot_download = None
        self.LocalEntryNotFoundError = None
        self.timm = None
        self.load_safetensors = None
        self.ViTImageProcessor = None
        self.ViTForImageClassification = None
        self.loaded: "OrderedDict[str, LoadedModelBundle]" = OrderedDict()

    def ensure_core_libs(self) -> None:
        if self.libs_ready:
            return
        configure_env(self.cache_dir)
        emit_status("starting_python")
        t0 = time.perf_counter()
        import numpy as np
        from PIL import Image, UnidentifiedImageError
        import torch
        from huggingface_hub import snapshot_download
        from huggingface_hub.errors import LocalEntryNotFoundError

        Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS
        self.np = np
        self.Image = Image
        self.UnidentifiedImageError = UnidentifiedImageError
        self.torch = torch
        self.snapshot_download = snapshot_download
        self.LocalEntryNotFoundError = LocalEntryNotFoundError
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.import_ms = round((time.perf_counter() - t0) * 1000)
        self.libs_ready = True
        emit_status("ready", device=self.device, importMs=self.import_ms, loadedModels=list(self.loaded.keys()))

    def _ensure_transformers(self) -> None:
        if self.ViTImageProcessor is None or self.ViTForImageClassification is None:
            t0 = time.perf_counter()
            from transformers import ViTForImageClassification, ViTImageProcessor

            self.ViTImageProcessor = ViTImageProcessor
            self.ViTForImageClassification = ViTForImageClassification
            self.import_ms += round((time.perf_counter() - t0) * 1000)

    def _ensure_timm(self) -> None:
        if self.timm is None or self.load_safetensors is None:
            t0 = time.perf_counter()
            import timm
            from safetensors.torch import load_file as load_safetensors

            self.timm = timm
            self.load_safetensors = load_safetensors
            self.import_ms += round((time.perf_counter() - t0) * 1000)

    def _resolve_model_spec(self, model_id: str) -> Dict[str, Any]:
        spec = self.models_spec.get(model_id)
        if spec:
            return spec
        # Allow explicit test override (e.g., nonexistent repo ID for load-failure tests)
        return {
            "modelId": model_id,
            "runtime": "transformers_vit",
            "architecture": "ViTForImageClassification",
            "requiredFiles": ["config.json", "preprocessor_config.json", "model.safetensors"],
            "minWeightBytes": 1_000_000,
            "license": "Unknown",
            "multiCrop": False,
            "hasHealthyClass": False,
            "hasInvalidClass": False,
            "uncertainThresholdPct": 65,
            "outOfDomainThresholdPct": 40,
            "inputSize": 224,
            "limitations": ["Custom/unregistered model override."],
        }

    def get_or_load_model(self, model_id: str) -> LoadedModelBundle:
        self.ensure_core_libs()

        if model_id in self.loaded:
            self.loaded.move_to_end(model_id)
            return self.loaded[model_id]

        spec = self._resolve_model_spec(model_id)
        runtime = str(spec.get("runtime", "transformers_vit"))
        required_files = list(spec.get("requiredFiles") or ["config.json", "model.safetensors"])
        min_weight_bytes = int(spec.get("minWeightBytes") or 1_000_000)
        hub_cache = str(self.cache_dir / "hub")

        # 1. Local cache check first (zero network call if cached)
        snapshot_path: Optional[Path] = None
        cache_hit = False
        t_dl0 = time.perf_counter()
        try:
            local_dir = self.snapshot_download(
                repo_id=model_id,
                cache_dir=hub_cache,
                local_files_only=True,
                allow_patterns=required_files,
            )
            cand = Path(local_dir)
            ok, reason = verify_snapshot_dir(cand, required_files, min_weight_bytes, runtime)
            if ok:
                snapshot_path = cand
                cache_hit = True
            else:
                cleanup_incomplete_files(self.cache_dir)
                if is_offline_forced():
                    raise RuntimeError(f"MODEL_LOAD_FAILED:{reason}")
                shutil.rmtree(cand, ignore_errors=True)
        except self.LocalEntryNotFoundError:
            snapshot_path = None
        except RuntimeError:
            raise
        except Exception as exc:
            if is_offline_forced():
                raise RuntimeError(f"MODEL_LOAD_FAILED:Cached model check failed: {exc}") from exc
            snapshot_path = None

        # 2. Download once if missing locally
        if snapshot_path is None:
            if is_offline_forced():
                raise RuntimeError(
                    f"MODEL_DOWNLOAD_FAILED:Offline mode is enabled and model '{model_id}' is not cached locally."
                )
            emit_status("downloading", modelId=model_id, cacheHit=False)
            try:
                downloaded = self.snapshot_download(
                    repo_id=model_id,
                    cache_dir=hub_cache,
                    local_files_only=False,
                    allow_patterns=required_files,
                )
                snapshot_path = Path(downloaded)
                cache_hit = False
            except Exception as exc:
                cleanup_incomplete_files(self.cache_dir)
                msg = str(exc)
                if "404" in msg or "Repository Not Found" in msg or "not found" in msg.lower():
                    raise RuntimeError(
                        f"MODEL_LOAD_FAILED:Model repository '{model_id}' could not be found: {msg[:200]}"
                    ) from exc
                raise RuntimeError(
                    f"MODEL_DOWNLOAD_FAILED:Could not download '{model_id}' from Hugging Face: {msg[:220]}"
                ) from exc

        download_ms = round((time.perf_counter() - t_dl0) * 1000)
        ok, reason = verify_snapshot_dir(snapshot_path, required_files, min_weight_bytes, runtime)
        if not ok:
            raise RuntimeError(f"MODEL_LOAD_FAILED:{reason}")

        # 3. Load weights into memory (evict LRU if exceeding MAX_LOADED_MODELS)
        emit_status("loading", modelId=model_id, cacheHit=cache_hit)
        t_load0 = time.perf_counter()
        try:
            if runtime == "timm_convnext":
                self._ensure_timm()
                cfg = json.loads((snapshot_path / "config.json").read_text(encoding="utf-8"))
                arch = str(cfg.get("architecture") or spec.get("architecture") or "convnext_small")
                labels = [str(x) for x in cfg["label_names"]]
                pre_cfg = cfg.get("pretrained_cfg") or {}
                input_size = int((pre_cfg.get("input_size") or [3, 224, 224])[1])
                mean = [float(x) for x in (pre_cfg.get("mean") or spec.get("mean") or [0.485, 0.456, 0.406])]
                std = [float(x) for x in (pre_cfg.get("std") or spec.get("std") or [0.229, 0.224, 0.225])]

                model = self.timm.create_model(arch, pretrained=False, num_classes=len(labels))
                state_dict = self.load_safetensors(str(snapshot_path / "model.safetensors"))
                model.load_state_dict(state_dict, strict=True)
                model.to(self.device)
                model.eval()
                processor = None
            else:
                self._ensure_transformers()
                processor = self.ViTImageProcessor.from_pretrained(str(snapshot_path), local_files_only=True)
                model = self.ViTForImageClassification.from_pretrained(str(snapshot_path), local_files_only=True)
                model.to(self.device)
                model.eval()
                raw_id2label = getattr(model.config, "id2label", {}) or {}
                labels = [str(raw_id2label[k]) for k in sorted(raw_id2label.keys(), key=lambda x: int(x))]
                input_size = int(spec.get("inputSize") or 224)
                mean = [0.5, 0.5, 0.5]
                std = [0.5, 0.5, 0.5]

            weights_bytes = (snapshot_path / spec.get("weightsFile", "model.safetensors")).stat().st_size
        except Exception as exc:
            raise RuntimeError(
                f"MODEL_LOAD_FAILED:Failed to load model '{model_id}' ({runtime}): {str(exc)[:220]}"
            ) from exc

        load_ms = round((time.perf_counter() - t_load0) * 1000)

        # Enforce bounded LRU memory cap
        while len(self.loaded) >= MAX_LOADED_MODELS:
            evicted_id, _ = self.loaded.popitem(last=False)
            emit_status("evicted", evictedModelId=evicted_id)

        bundle = LoadedModelBundle(
            model_id=model_id,
            runtime=runtime,
            spec=spec,
            model=model,
            processor=processor,
            labels=labels,
            cache_hit=cache_hit,
            download_ms=download_ms,
            load_ms=load_ms,
            weights_bytes=weights_bytes,
            device=self.device,
            input_size=input_size,
            mean=mean,
            std=std,
        )
        self.loaded[model_id] = bundle

        emit_status(
            "ready",
            modelId=model_id,
            runtime=runtime,
            cacheHit=cache_hit,
            device=self.device,
            importMs=self.import_ms,
            downloadMs=download_ms,
            loadMs=load_ms,
            weightsBytes=weights_bytes,
            numClasses=len(labels),
            loadedModels=list(self.loaded.keys()),
        )
        return bundle

    def _preprocess_timm(self, img: Any, input_size: int, mean: List[float], std: List[float]) -> Any:
        # Matches upstream model card training resize (224x224 bilinear RGB + ImageNet mean/std) without torchvision dependency
        resized = img.resize((input_size, input_size), self.Image.BILINEAR)
        arr = self.np.asarray(resized, dtype=self.np.float32) / 255.0
        mean_arr = self.np.asarray(mean, dtype=self.np.float32).reshape(1, 1, 3)
        std_arr = self.np.asarray(std, dtype=self.np.float32).reshape(1, 1, 3)
        norm = (arr - mean_arr) / std_arr
        chw = self.np.transpose(norm, (2, 0, 1))
        return self.torch.from_numpy(chw).unsqueeze(0).to(self.device)

    def predict(self, image_path: str, model_id: str, crop_id: str = "", crop_name: str = "") -> Dict[str, Any]:
        self.ensure_core_libs()

        img_path = Path(image_path)
        if not img_path.exists():
            return {
                "ok": False,
                "errorCode": "invalid_image",
                "error": "Uploaded image file could not be found on the server.",
            }

        # Validate image bytes before downloading/loading a model
        try:
            with self.Image.open(img_path) as opened:
                opened.verify()
            with self.Image.open(img_path) as reopened:
                img = reopened.convert("RGB")
                width, height = img.size
                if width < 16 or height < 16:
                    return {
                        "ok": False,
                        "errorCode": "invalid_image",
                        "error": f"Image is too small ({width}x{height}px). Please upload a clear leaf photo.",
                    }
        except self.Image.DecompressionBombError:
            return {
                "ok": False,
                "errorCode": "invalid_image",
                "error": "Image dimensions are excessively large. Please upload a smaller photo.",
            }
        except (self.UnidentifiedImageError, OSError, SyntaxError, ValueError):
            return {
                "ok": False,
                "errorCode": "invalid_image",
                "error": "The uploaded file could not be read as a valid image. Please upload a JPEG, PNG, or WebP photo.",
            }

        bundle = self.get_or_load_model(model_id)

        sleep_ms = int(os.environ.get("DISEASE_TEST_INFER_DELAY_MS", "0") or "0")
        if sleep_ms > 0:
            time.sleep(sleep_ms / 1000.0)

        t_inf0 = time.perf_counter()
        with self.torch.inference_mode():
            if bundle.runtime == "timm_convnext":
                tensor = self._preprocess_timm(img, bundle.input_size, bundle.mean, bundle.std)
                logits = bundle.model(tensor)
            else:
                inputs = bundle.processor(images=img, return_tensors="pt")
                inputs = {k: v.to(bundle.device) for k, v in inputs.items()}
                logits = bundle.model(**inputs).logits

            probs = self.torch.nn.functional.softmax(logits, dim=-1)[0]
            top_k = min(3, probs.shape[0])
            values, indices = self.torch.topk(probs, k=top_k)

        inference_ms = round((time.perf_counter() - t_inf0) * 1000)

        preds = []
        for score, idx in zip(values.tolist(), indices.tolist()):
            raw_label = bundle.labels[int(idx)] if int(idx) < len(bundle.labels) else f"class_{idx}"
            preds.append(
                {
                    "label": raw_label,
                    "labelFormatted": format_label(raw_label),
                    "confidencePct": round(float(score) * 100.0, 1),
                }
            )

        top = preds[0]
        raw_top = top["label"]
        conf = top["confidencePct"]
        ood_thresh = float(bundle.spec.get("outOfDomainThresholdPct") or 40.0)
        unc_thresh = float(bundle.spec.get("uncertainThresholdPct") or 65.0)

        # Check multi-crop mismatch (e.g. Wheat selected on wambugu71 ViT, photo predicted as Corn)
        crop_entry = self.crops_by_id.get(crop_id)
        expected_prefixes = list((crop_entry or {}).get("expectedClassPrefixes") or [])
        crop_mismatch = False
        if bundle.spec.get("multiCrop") and expected_prefixes and raw_top.lower() != "invalid":
            if not any(raw_top.startswith(p) for p in expected_prefixes):
                crop_mismatch = True

        is_out_of_domain = raw_top.lower() == "invalid" or conf < ood_thresh
        is_uncertain = (not is_out_of_domain) and (not crop_mismatch) and conf < unc_thresh
        if crop_mismatch:
            status = "crop_mismatch"
        elif is_out_of_domain:
            status = "out_of_domain"
        elif is_uncertain:
            status = "uncertain"
        else:
            status = "suspected_result"

        explanation_en, explanation_te = build_confidence_explanation(
            conf, is_out_of_domain, is_uncertain, crop_mismatch, len(bundle.labels)
        )
        next_steps = get_next_steps(raw_top, is_out_of_domain, is_uncertain, crop_mismatch)

        limitations = list(bundle.spec.get("limitations") or [])
        if not bundle.spec.get("hasInvalidClass"):
            limitations.append(
                "This crop-specific model does not have an 'Invalid' rejection class — ensure the photo clearly shows the selected crop."
            )

        return {
            "ok": True,
            "modelConnected": True,
            "modelId": bundle.model_id,
            "modelDisplayName": bundle.spec.get("displayName", bundle.model_id),
            "runtime": bundle.runtime,
            "architecture": bundle.spec.get("architecture"),
            "baseModel": bundle.spec.get("baseModel"),
            "license": bundle.spec.get("license"),
            "datasetProvenance": bundle.spec.get("datasetProvenance"),
            "validationEvidence": bundle.spec.get("validationEvidence"),
            "hasHealthyClass": bool(bundle.spec.get("hasHealthyClass", False)),
            "hasInvalidClass": bool(bundle.spec.get("hasInvalidClass", False)),
            "supportedClasses": bundle.labels,
            "status": status,
            "cropMismatch": crop_mismatch,
            "isUncertain": is_uncertain,
            "isOutOfDomain": is_out_of_domain,
            "topLabel": raw_top,
            "topLabelFormatted": format_label(raw_top),
            "confidencePct": conf,
            "confidenceExplanationEn": explanation_en,
            "confidenceExplanationTe": explanation_te,
            "top3": preds,
            "recommendedStepsEn": next_steps["en"],
            "recommendedStepsTe": next_steps["te"],
            "imageSize": {"width": width, "height": height},
            "timings": {
                "importMs": self.import_ms,
                "downloadMs": bundle.download_ms,
                "loadMs": bundle.load_ms,
                "inferenceMs": inference_ms,
                "cacheHit": bundle.cache_hit,
                "device": bundle.device,
                "weightsBytes": bundle.weights_bytes,
                "loadedModelsCount": len(self.loaded),
            },
            "limitations": limitations,
        }


def parse_init_error(exc: Exception) -> Tuple[str, str]:
    raw = str(exc)
    for prefix, code in (
        ("MODEL_DOWNLOAD_FAILED:", "model_download_failed"),
        ("MODEL_LOAD_FAILED:", "model_load_failed"),
        ("CLASSIFIER_UNAVAILABLE:", "classifier_unavailable"),
    ):
        if raw.startswith(prefix):
            return code, raw[len(prefix) :].strip()
    return "classifier_unavailable", raw[:260]


def serve() -> None:
    manager = MultiModelDiseaseManager()
    try:
        manager.ensure_core_libs()
    except Exception as exc:
        code, message = parse_init_error(exc)
        emit({"event": "init_error", "errorCode": code, "error": message})
        sys.exit(2)

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
        except json.JSONDecodeError:
            emit({"id": None, "ok": False, "errorCode": "invalid_request", "error": "Malformed JSON command."})
            continue

        req_id = req.get("id")
        cmd = req.get("cmd")

        if cmd == "shutdown":
            emit({"id": req_id, "ok": True, "bye": True})
            break

        if cmd == "health":
            emit(
                {
                    "id": req_id,
                    "ok": True,
                    "ready": manager.libs_ready,
                    "device": manager.device,
                    "importMs": manager.import_ms,
                    "loadedModels": list(manager.loaded.keys()),
                    "registeredModels": len(manager.models_spec),
                    "registeredCrops": len(manager.crops_by_id),
                }
            )
            continue

        if cmd == "predict":
            model_id = str(req.get("modelId") or os.environ.get("DISEASE_MODEL_ID") or DEFAULT_MODEL_ID).strip()
            crop_id = str(req.get("cropId") or "").strip()
            crop_name = str(req.get("cropName") or "").strip()
            try:
                result = manager.predict(str(req.get("imagePath", "")), model_id, crop_id=crop_id, crop_name=crop_name)
                emit({"id": req_id, **result})
            except Exception as exc:
                code, message = parse_init_error(exc)
                emit({"id": req_id, "ok": False, "errorCode": code, "error": message})
            continue

        emit({"id": req_id, "ok": False, "errorCode": "unknown_command", "error": f"Unknown command: {cmd}"})


if __name__ == "__main__":
    serve()
