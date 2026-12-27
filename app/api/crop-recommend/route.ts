import { NextRequest, NextResponse } from "next/server";
import { spawn } from "node:child_process";
import path from "node:path";

interface CropRecInput {
  N?: number | null;
  P?: number | null;
  K?: number | null;
  temperature?: number | null;
  humidity?: number | null;
  ph?: number | null;
  rainfall?: number | null;
}

const REQUIRED_FIELDS: (keyof CropRecInput)[] = [
  "N",
  "P",
  "K",
  "temperature",
  "humidity",
  "ph",
  "rainfall",
];

function runPythonPredictor(payload: Record<string, number>): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(process.cwd(), "ml", "predict_crop.py");
    const proc = spawn("python", [scriptPath], { cwd: process.cwd() });
    let stdout = "";
    let stderr = "";

    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error("Crop recommender timed out."));
    }, 30000);

    proc.stdout.on("data", (d) => (stdout += d.toString()));
    proc.stderr.on("data", (d) => (stderr += d.toString()));
    proc.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    proc.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(new Error(stderr || stdout || `Exit code ${code}`));
        return;
      }
      try {
        resolve(JSON.parse(stdout));
      } catch {
        reject(new Error("Invalid JSON returned from crop recommender."));
      }
    });

    proc.stdin.write(JSON.stringify(payload));
    proc.stdin.end();
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as CropRecInput;

    // NEVER invent missing soil NPK or pH values!
    const missing = REQUIRED_FIELDS.filter((key) => {
      const val = body[key];
      return val === null || val === undefined || !Number.isFinite(Number(val));
    });

    if (missing.length > 0) {
      return NextResponse.json({
        status: "missing_inputs",
        missingFields: missing,
        message:
          "Required soil or climate measurements are missing. AgriSphere never invents soil NPK values — please enter values from your Soil Health Card / lab test.",
        recommendations: [],
        provenance: {
          origin: "reference",
          source: "Input completeness check",
          timestamp: new Date().toISOString(),
        },
      });
    }

    const numericPayload = {
      N: Number(body.N),
      P: Number(body.P),
      K: Number(body.K),
      temperature: Number(body.temperature),
      humidity: Number(body.humidity),
      ph: Number(body.ph),
      rainfall: Number(body.rainfall),
    };

    // Basic agronomic feasibility bounds check
    const warnings: string[] = [];
    if (numericPayload.ph < 3.5 || numericPayload.ph > 9.5) {
      warnings.push(`Unusual soil pH (${numericPayload.ph}) — confirm lab report units.`);
    }
    if (numericPayload.rainfall < 0 || numericPayload.rainfall > 500) {
      warnings.push(`Seasonal rainfall (${numericPayload.rainfall} mm) is outside typical training range (20–300 mm).`);
    }
    if (numericPayload.temperature < 0 || numericPayload.temperature > 50) {
      warnings.push(`Temperature (${numericPayload.temperature}°C) is outside typical range.`);
    }

    const result = await runPythonPredictor(numericPayload);

    return NextResponse.json({
      status: "ok",
      ...result,
      feasibilityWarnings: warnings,
      provenance: {
        origin: "model_prediction",
        source: "AgriSphere RandomForest Crop Recommender (scikit-learn, 22 crops)",
        timestamp: new Date().toISOString(),
        note: "Trained on compact 2,200-row public dataset — always verify locally with KVK/extension officer.",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "error",
        error: err instanceof Error ? err.message : "Crop recommendation service failed.",
      },
      { status: 500 }
    );
  }
}
