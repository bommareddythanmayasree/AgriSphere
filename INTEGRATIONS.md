# AgriSphere — External Integrations & Configuration

## Zero-Credential Operation (Default)
AgriSphere runs fully out of the box with **zero API keys and zero recurring service costs**.

| Service | Route | Key Required? | Cost | Fallback |
| :--- | :--- | :--- | :--- | :--- |
| **Open-Meteo Weather** | `GET /api/weather` | No | Free (non-commercial) | Falls back to `data/weather.json` with `Sample` provenance |
| **ISRIC SoilGrids v2.0** | `GET /api/soil-lookup` | No | Free (CC BY 4.0) | Displays friendly offline notice; farmer enters lab card directly |
| **NASA POWER** | `GET /api/climate` | No | Free (public domain) | Gracefully hidden when unreachable |
| **OpenStreetMap Tiles** | Client MapLibre layer | No | Free (fair use) | Toggle to `Simple View` grid canvas offline |
| **Browser Web Speech API** | Client (`hooks/useVoice.ts`) | No | Free (built into OS/browser) | Clear notice when unsupported; typing/reading always works |

## Optional Environment Variables (For Production Deployments)
Create `.env.local` (already git-ignored in `.gitignore`):

```env
# Google Gemini API key (server-only — NEVER prefix with NEXT_PUBLIC_)
GEMINI_API_KEY=

# Optional override model name (defaults to verified gemini-2.5-flash with gemini-2.5-flash-lite fallback)
GEMINI_MODEL=gemini-2.5-flash

# Optional external FastAPI PyTorch/ONNX pathology inference service
PLANT_DISEASE_MODEL_URL=
```

When `GEMINI_API_KEY` is absent, rate-limited (`429`), or times out, `POST /api/assistant` safely falls back to the deterministic multi-agent orchestrator. Never expose server secrets with the `NEXT_PUBLIC_` prefix.

## Persistence Strategy
- Current client-side persistence uses browser `localStorage` wrapped cleanly inside `services/*` repository modules so migrating to PostgreSQL + PostGIS / FastAPI requires swapping only the service adapters.
- Farmers can export their full workspace as a JSON backup from **More → Settings**.
