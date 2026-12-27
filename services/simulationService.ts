import { STORAGE_KEYS } from "@/lib/constants";
import { LastSimulationSummary, SimulationOutcome, SimulatorHandoff } from "@/types";
import { readStorage, resolveAsync, writeStorage } from "./storage";

const SIM_KEY = "agrisphere_v2_saved_simulations";

export const simulationService = {
  async listSaved(farmId?: string): Promise<SimulationOutcome[]> {
    const all = readStorage<SimulationOutcome[]>(SIM_KEY, []);
    return resolveAsync(farmId ? all.filter((s) => s.farmId === farmId) : all);
  },

  async saveScenario(outcome: SimulationOutcome): Promise<SimulationOutcome[]> {
    const all = readStorage<SimulationOutcome[]>(SIM_KEY, []);
    const next = [outcome, ...all].slice(0, 24);
    writeStorage(SIM_KEY, next);
    return resolveAsync(next);
  },

  async deleteScenario(id: string): Promise<SimulationOutcome[]> {
    const all = readStorage<SimulationOutcome[]>(SIM_KEY, []);
    const next = all.filter((s) => s.id !== id);
    writeStorage(SIM_KEY, next);
    return resolveAsync(next);
  },

  async saveHandoff(handoff: SimulatorHandoff): Promise<void> {
    writeStorage(STORAGE_KEYS.SIMULATOR_HANDOFF, handoff);
    await resolveAsync(null);
  },

  async getHandoff(farmId?: string | null): Promise<SimulatorHandoff | null> {
    const handoff = readStorage<SimulatorHandoff | null>(STORAGE_KEYS.SIMULATOR_HANDOFF, null);
    if (!handoff) return resolveAsync(null);
    if (farmId && handoff.farmId && handoff.farmId !== farmId) return resolveAsync(null);
    return resolveAsync(handoff);
  },

  async clearHandoff(): Promise<void> {
    writeStorage(STORAGE_KEYS.SIMULATOR_HANDOFF, null);
    await resolveAsync(null);
  },

  async saveLastSimulation(summary: LastSimulationSummary): Promise<void> {
    writeStorage(STORAGE_KEYS.LAST_SIMULATION_CONTEXT, summary);
    await resolveAsync(null);
  },

  async getLastSimulation(farmId?: string | null): Promise<LastSimulationSummary | null> {
    const sim = readStorage<LastSimulationSummary | null>(STORAGE_KEYS.LAST_SIMULATION_CONTEXT, null);
    if (!sim) return resolveAsync(null);
    if (farmId && sim.farmId && sim.farmId !== farmId) return resolveAsync(null);
    return resolveAsync(sim);
  },
};
