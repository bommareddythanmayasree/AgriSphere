import ledgerSeed from "@/data/finance.seed.json";
import { STORAGE_KEYS } from "@/lib/constants";
import { generateId } from "@/lib/utils";
import { CreateLedgerInput, LedgerEntry } from "@/types";
import { readStorage, resolveAsync, writeStorage } from "./storage";

const DEFAULT_LEDGER = ledgerSeed as LedgerEntry[];

function getStoredLedger(): LedgerEntry[] {
  const stored = readStorage<LedgerEntry[] | null>(STORAGE_KEYS.LEDGER, null);
  if (!stored || !Array.isArray(stored)) {
    return DEFAULT_LEDGER;
  }
  return stored;
}

export const financeService = {
  async listEntries(farmId?: string): Promise<LedgerEntry[]> {
    const all = getStoredLedger();
    const filtered = farmId ? all.filter((e) => e.farmId === farmId) : all;
    return resolveAsync(
      [...filtered].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    );
  },

  async createEntry(input: CreateLedgerInput): Promise<LedgerEntry> {
    const all = getStoredLedger();
    const created: LedgerEntry = {
      id: generateId("led"),
      ...input,
      isSample: false,
    };
    writeStorage(STORAGE_KEYS.LEDGER, [created, ...all]);
    return resolveAsync(created);
  },

  async deleteEntry(id: string): Promise<LedgerEntry[]> {
    const all = getStoredLedger();
    const next = all.filter((e) => e.id !== id);
    writeStorage(STORAGE_KEYS.LEDGER, next);
    return resolveAsync(next);
  },

  async resetDemoLedger(): Promise<LedgerEntry[]> {
    writeStorage(STORAGE_KEYS.LEDGER, DEFAULT_LEDGER);
    return resolveAsync(DEFAULT_LEDGER);
  },

  exportCsv(entries: LedgerEntry[]): string {
    const headers = ["Date", "Type", "Category", "Description", "Crop", "Amount (INR)", "Payment Mode"];
    const rows = entries.map((e) => [
      e.date,
      e.type,
      e.category,
      `"${e.description.replace(/"/g, '""')}"`,
      e.crop ?? "",
      e.amountInr.toString(),
      e.paymentMode,
    ]);
    return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  },
};
