# AgriSphere — Model & Intelligence Audit Documentation

## Actual Implementation Status (Audited)

| Capability | Status | Details |
| :--- | :--- | :--- |
| **Crop Recommendation (ML)** | **Fully Operational (Local Trained ML)** | `ml/train_crop_recommender.py` → `ml/artifacts/crop_recommender.joblib` (`RandomForestClassifier`, 22 crops, 7 features). Called live by `POST /api/crop-recommend`. Never invents missing soil NPK. |
| **Early Warning Intelligence** | **Fully Operational (Evidence Engine)** | `lib/agronomy/earlyWarning.ts` + `POST /api/early-warnings`. Evaluates heat stress, heavy rainfall, dry spells, FAO-56 water stress, crop-stage vulnerability, and disease-conducive humid weather using live Open-Meteo data. |
| **Crop Disease Image Classification** | **Operational Multi-Model Registry (17/28 Crops)** | Central registry [data/disease-model-registry.json](data/disease-model-registry.json) + [lib/ml/diseaseRegistry.ts](lib/ml/diseaseRegistry.ts) + multi-runtime persistent worker [ml/disease_worker.py](ml/disease_worker.py) (`transformers_vit` + `timm_convnext`, bounded LRU cache max 2 models in RAM). Covers **15 Supported**, **2 Partially Supported**, and **11 Not Yet Supported** crops honestly via `POST /api/crop-health/analyze` and `GET /api/crop-health/status`. |
| **Gemini Conversational Assistant** | **Fully Operational (Live Verified)** | Official `@google/genai` SDK calling `gemini-2.5-flash` (fallback `gemini-2.5-flash-lite`) server-side in `lib/agents/gemini.ts`, grounded in 7 structured agents. |
| **Irrigation Calculations** | **Fully Operational (Deterministic)** | FAO-56 single-crop balance (`ET₀ × Kc − effective rain ÷ efficiency`) in `lib/agronomy/engine.ts`. |
| **Decision Simulation (6 Scenarios)** | **Fully Operational (Deterministic)** | `lib/simulation/engine.ts` (`/simulate`). |
| **Yield Prediction (ML)** | **Baseline Script Only** | `ml/yield_baseline.py` (leave-one-year-out MAE/RMSE). UI displays crop-specific reference bands honestly — NOT trained regional yield ML. |
| **Satellite Vegetation (NDVI)** | **Not Implemented** | Requires Sentinel-2 / Copernicus or Earth Engine tile pipeline (future work). |

## External Repo Audit: `baburampatel/smartcrop`
Directly inspected via GitHub API:
- **License**: **NONE** (`LICENSE` returns HTTP 404) — **not redistributed**.
- **Artifacts present**: `crop_classifier.joblib`, `feature_pipeline.joblib`, `yield_predictor.joblib`, `training_results.json`.
- **Reported metrics (`training_results.json`)**: XGBoost test Top-1 = **72.85%**, Top-3 = **95.21%** — lower than its own reported baseline (**92.64%**), with severe class imbalance (`class 3 precision = 0.02`, `support = 1.0`).
- **Decision**: Built our own clean, reproducible scikit-learn `RandomForestClassifier` trained on the public 2,200-row 22-crop dataset (`ml/data/crop_recommendation.csv`).

## AgriSphere Crop Recommender Evaluation (`ml/artifacts/crop_metrics.json`)
- **Algorithm**: `RandomForestClassifier(n_estimators=200, max_depth=14, min_samples_leaf=2, random_state=42)`
- **Dataset**: 2,200 rows, 22 crops (`1,760` train / `440` stratified test)
- **5-Fold Stratified CV Accuracy**: **99.26% ± 0.61%**
- **Held-out Test Top-1**: **99.32%** | **Top-3**: **100.0%** | **Macro F1**: **0.9932**
- **Limitation**: Compact idealized public dataset; high offline accuracy does not guarantee field yield. Always validate with local Soil Health Cards and extension officers.

## Multi-Model Crop Disease Registry (`data/disease-model-registry.json`)
Audited every crop across `data/crops.json` (8), `lib/i18n.ts` (+1 Chilli), `ml/artifacts/crop_feature_stats.json` (+18 recommender crops), and the existing ViT model (+1 Potato) = **28 crops total**.

- **15 Supported Crops (Verified Licensed Models, Healthy Class Present):**
  - `wheat`, `potato` → `wambugu71/crop_leaf_diseases_vit` (`transformers_vit`, 22.1 MB, `MIT`/`Apache-2.0` card note, 13 classes incl. `Invalid`)
  - `rice` → `ixrbhii/rice-disease-convnext` (`timm_convnext`, 99.0 MB, `CC-BY-4.0`, 14 classes; fallback: `wambugu71`)
  - `maize` → `ixrbhii/maize-disease-convnext` (`timm_convnext`, 99.0 MB, `CC-BY-4.0`, 11 classes; fallback: `wambugu71`)
  - `soybean` (6 cls), `apple` (8 cls), `banana` (10 cls), `coconut` (11 cls), `coffee` (7 cls), `grapes` (11 cls), `mango` (8 cls), `orange`/citrus (8 cls), `papaya` (8 cls), `pomegranate` (5 cls), `watermelon` (4 cls) → matching `ixrbhii/*-disease-convnext` (`timm_convnext`, ~99 MB each, `CC-BY-4.0`, lazy per-crop download, same-dataset held-out test splits — lower field accuracy expected).
- **2 Partially Supported Crops (Explicit Caveats):**
  - `cotton` → `YaswanthReddy23/ViT_Cotton` (`transformers_vit`, 343.2 MB, `Apache-2.0`, 7 classes — **caveat:** upstream model card lists "unknown dataset", no Indian bollworm classes).
  - `jute` → `dimasichsanul/jute_pest_classification` (`transformers_vit`, 343.3 MB, `Apache-2.0`, UCI Jute Pest Dataset, 17 **pest-only** classes — **caveat:** no `Healthy` class and no fungal leaf diseases).
- **11 Not Yet Supported Crops (Honest Symptom Guidance Only — Never Rerouted):**
  - `chickpea`, `mustard`, `onion`, `chilli`, `blackgram`, `kidneybeans`, `lentil`, `mothbeans`, `mungbean`, `muskmelon`, `pigeonpeas`.
  - Intentionally excluded unverified/unlicensed candidates (e.g., `appdevop666/onion-leaf-disease-v2-hf` lacks license/provenance/English labels; bell-pepper models are excluded from `chilli`; lentil grain classifiers do not detect foliar diseases).
- **Verified Multi-Model Worker Measurements (Windows CPU, 2026-12-27):**
  - `wambugu71/crop_leaf_diseases_vit` (Wheat selected, Corn rust image): flagged `cropMismatch: true` (`Corn___Common_Rust`, `100%`, `downloadMs=3 ms`, `inferenceMs=136–848 ms`).
  - `ixrbhii/maize-disease-convnext` (lazy download `99.0 MB` + inference): `Common Rust` `94.8%` (`downloadMs=29,281`, `loadMs=5,057`, `inferenceMs=547–989 ms`), `Healthy` `95.5%` (`1,022 ms`), restart `cacheHit=true` (`downloadMs=43 ms`).
  - `ixrbhii/apple-disease-convnext` (lazy download `99.0 MB` + inference + LRU eviction): `Apple Scab` `91.8%` (`downloadMs=24,669`, `loadMs=4,208`, `inferenceMs=633–1,142 ms`), evicted `wambugu71` at `DISEASE_MAX_LOADED_MODELS=2`.
  - 4-way concurrent HTTP multi-model uploads (`maize`, `apple`, `wheat` mismatch, `maize` fallback): all HTTP `200`, `58.5 s` total wall time from cold worker startup.
- **Original Single-Model Root Cause & Fix (2026-12-27):** Previously spawned a cold Python process per upload with a `60 s` kill timeout (`43–71 s` Python imports alone + `32.6 s` uncached download = `82.0 s`). Fixed via persistent JSON-lines worker (`ml/disease_worker.py` + `lib/ml/diseaseWorker.ts`).
- **Configurable Environment Variables**:
  - `DISEASE_CACHE_DIR` (default `ml/hf_cache`)
  - `DISEASE_MAX_LOADED_MODELS` (default `2`, LRU eviction)
  - `DISEASE_INIT_TIMEOUT_MS` (default `180000`)
  - `DISEASE_MODEL_DOWNLOAD_TIMEOUT_MS` (default `240000`)
  - `DISEASE_INFER_TIMEOUT_MS` (default `30000`)
  - `DISEASE_MAX_IMAGE_BYTES` (default `10485760` = 10 MB)
  - `DISEASE_HF_OFFLINE` (`1` forces cache-only mode)

## Crop Disease Classifier Baseline Details (`wambugu71/crop_leaf_diseases_vit`)
- **Hugging Face Repo**: `https://huggingface.co/wambugu71/crop_leaf_diseases_vit` (Note: upstream README snippet contains a typo `wambugu1738/crop_leaf_diseases_vit`; AgriSphere uses the verified repo `wambugu71/crop_leaf_diseases_vit`.)
- **Base Model**: `WinKawaks/vit-tiny-patch16-224` (`hidden_size=192`, `num_hidden_layers=12`, `num_attention_heads=3`, `patch_size=16`)
- **Architecture**: `ViTForImageClassification`
- **Actual File Sizes (verified via Hugging Face API)**:
  - `model.safetensors`: **`22,130,420` bytes (~22.13 MB)** — *correcting earlier `~340 MB` estimate*
  - `config.json`: `1,428` bytes
  - `preprocessor_config.json`: `325` bytes
- **Preprocessing (`preprocessor_config.json`)**: `ViTImageProcessor` — resize `224×224` (`resample=2`), rescale `1/255`, normalize `mean=[0.5, 0.5, 0.5]`, `std=[0.5, 0.5, 0.5]`.
- **License Note (Discrepancy Verified in Upstream Card)**: HF YAML frontmatter lists `license: mit`, while the prose Model Details section states `Apache 2.0`. Both are permissive open-source licenses — review the upstream repository before commercial redistribution.
- **Verified `config.json` `id2label` Classes (13)**:
  - `0`: `Corn___Common_Rust`, `1`: `Corn___Gray_Leaf_Spot`, `2`: `Corn___Healthy`, `3`: `Invalid`
  - `4`: `Potato___Early_Blight`, `5`: `Potato___Healthy`, `6`: `Potato___Late_Blight`
  - `7`: `Rice___Brown_Spot`, `8`: `Rice___Healthy`, `9`: `Rice___Leaf_Blast`
  - `10`: `Wheat___Brown_Rust`, `11`: `Wheat___Healthy`, `12`: `Wheat___Yellow_Rust`
  - *Note*: The upstream README prose table mentions `Corn Leaf Blight` and `Rice Hispa`, neither of which exists in `config.json` `id2label`.
- **Upstream Author-Reported Evaluation (Unverified Independently)**: 20% validation split mixing public and private data: Accuracy `98%`, Precision `97%`, Recall `97%`, F1 `96%`. No per-class table or independent field test set is provided; treat strictly as author-reported metrics, not field accuracy.
- **Root Cause & Fix (2026-12-27)**: Previously, `POST /api/crop-health/analyze` spawned a fresh cold Python process per upload with a `60 s` timeout and no cached weights. On Windows CPU (`torch 2.7.1+cpu`, `transformers 4.52.4`), cold Python imports alone measured **`43.1–70.8 s`** (empty-cache cold start **`82.0 s`** including **`32.6 s`** download). Replaced with a persistent lazy-loaded worker (`ml/disease_worker.py` + `lib/ml/diseaseWorker.ts`) that loads once, caches weights persistently under `ml/hf_cache` (gitignored), deduplicates concurrent initialization, serializes inference safely via FIFO queue, verifies `model.safetensors` size and `config.json`, enforces a `10 MB` upload cap (`413`), and validates image integrity with Pillow (`400`).
- **Measured Timings (Windows CPU, 2026-12-27)**:
  - Direct worker cold start (empty `ml/hf_cache`): `82,042 ms` wall (`importMs=48,204`, `downloadMs=32,584`, `loadMs=764`)
  - Direct worker restart (cached `ml/hf_cache`): `72,931 ms` wall under parallel build load (`importMs=70,771`, `downloadMs=37`, `loadMs=1,440`, `cacheHit=true`)
  - Next.js server first lazy init (3 concurrent POSTs sharing 1 init): `33,612 ms` wall (`importMs=31,794`, `downloadMs=15`, `loadMs=424`, `cacheHit=true`)
  - Warm inference: `88–509 ms` (`142 ms` total HTTP round-trip on cached single POST; `383 ms` inference on live UI upload)
- **Configurable Environment Variables**:
  - `DISEASE_MODEL_ID` (default `wambugu71/crop_leaf_diseases_vit`)
  - `DISEASE_CACHE_DIR` (default `ml/hf_cache`)
  - `DISEASE_INIT_TIMEOUT_MS` (default `180000`)
  - `DISEASE_INFER_TIMEOUT_MS` (default `30000`)
  - `DISEASE_MAX_IMAGE_BYTES` (default `10485760` = 10 MB)
  - `DISEASE_HF_OFFLINE` (`1` forces cache-only mode)
- **Safety & Limitations**: Does **not** cover Cotton, Onion, Chilli, or other crops. Confidence scores are relative visual similarity scores across the 13 trained classes — never confirmed lab diagnoses. Chemical pesticides are never prescribed solely from an image result.
