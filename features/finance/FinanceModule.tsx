"use client";

import React, { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Download, Plus, Trash2, Wallet } from "lucide-react";
import { downloadTextFile } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAsyncData, useFarmContext } from "@/hooks";
import { formatDateShort, formatINR } from "@/lib/format";
import { getCopy } from "@/lib/i18n";
import { financeService } from "@/services";
import { LedgerType } from "@/types";

export function FinanceModule() {
  const { selectedFarm, language } = useFarmContext();
  const copy = getCopy(language);
  const ledgerState = useAsyncData(
    () => financeService.listEntries(selectedFarm?.id),
    [selectedFarm?.id]
  );

  const [open, setOpen] = useState(false);
  const [type, setType] = useState<LedgerType>("expense");
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");

  const entries = ledgerState.data ?? [];
  const hasOnlySample = entries.length > 0 && entries.every((e) => e.isSample);
  const hasFarmerEntries = entries.some((e) => !e.isSample);

  const totals = useMemo(() => {
    const income = entries.filter((e) => e.type === "revenue").reduce((s, e) => s + e.amountInr, 0);
    const spent = entries.filter((e) => e.type === "expense").reduce((s, e) => s + e.amountInr, 0);
    return { income, spent, left: income - spent };
  }, [entries]);

  const maxBar = Math.max(totals.income, totals.spent, 1);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarm || !desc.trim() || Number(amount) <= 0) return;
    await financeService.createEntry({
      farmId: selectedFarm.id,
      date: new Date().toISOString().slice(0, 10),
      type,
      category: type === "revenue" ? "Crop Sale" : "Other",
      description: desc.trim(),
      amountInr: Math.round(Number(amount)),
      paymentMode: "Cash",
    });
    ledgerState.setData(await financeService.listEntries(selectedFarm.id));
    setDesc("");
    setAmount("");
    setOpen(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            {copy.more.items.finance.title}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {copy.more.items.finance.desc}
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="lg" className="rounded-full font-bold px-5">
              <Plus className="h-5 w-5" />
              {language === "te" ? "నమోదు చేయండి" : "Add Money Note"}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{language === "te" ? "ఆదాయం / ఖర్చు నమోదు" : "Record Income or Expense"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setType("expense")}
                  className={`rounded-2xl border-2 py-3 text-sm font-bold ${
                    type === "expense" ? "border-amber-600 bg-amber-50 text-amber-950" : "border-border"
                  }`}
                >
                  {language === "te" ? "ఖర్చు (−)" : "Spent (−)"}
                </button>
                <button
                  type="button"
                  onClick={() => setType("revenue")}
                  className={`rounded-2xl border-2 py-3 text-sm font-bold ${
                    type === "revenue" ? "border-forest-700 bg-forest-50 text-forest-900" : "border-border"
                  }`}
                >
                  {language === "te" ? "ఆదాయం (+)" : "Earned (+)"}
                </button>
              </div>
              <div className="space-y-1.5">
                <Label>{language === "te" ? "వివరణ" : "What for?"}</Label>
                <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="e.g. Seeds or crop sale" />
              </div>
              <div className="space-y-1.5">
                <Label>{language === "te" ? "మొత్తం (₹)" : "Amount (₹)"}</Label>
                <Input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} />
              </div>
              <Button type="submit" size="lg" className="w-full rounded-full font-bold">
                {copy.common.save}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* 3 Simple Visual Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-3xl border-2 border-forest-200 bg-forest-50/75 p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-forest-800">
            <ArrowDownLeft className="h-5 w-5" />
            {language === "te" ? "వచ్చిన డబ్బు" : "Money In"}
          </div>
          <div className="text-3xl font-bold tabular-nums text-foreground">{formatINR(totals.income)}</div>
          <div className="h-2.5 rounded-full bg-forest-200/70 overflow-hidden">
            <div className="h-full bg-forest-700 rounded-full" style={{ width: `${Math.round((totals.income / maxBar) * 100)}%` }} />
          </div>
        </div>

        <div className="rounded-3xl border-2 border-amber-200 bg-amber-50/80 p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
            <ArrowUpRight className="h-5 w-5" />
            {language === "te" ? "ఖర్చు చేసిన డబ్బు" : "Money Out"}
          </div>
          <div className="text-3xl font-bold tabular-nums text-foreground">{formatINR(totals.spent)}</div>
          <div className="h-2.5 rounded-full bg-amber-200/70 overflow-hidden">
            <div className="h-full bg-amber-600 rounded-full" style={{ width: `${Math.round((totals.spent / maxBar) * 100)}%` }} />
          </div>
        </div>

        <div className="rounded-3xl border border-border bg-card p-5 space-y-2 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-foreground">
            <Wallet className="h-5 w-5 text-forest-700" />
            {language === "te" ? "మిగిలినది" : "Balance"}
          </div>
          <div className="text-3xl font-bold tabular-nums text-foreground">{formatINR(totals.left)}</div>
          <Badge variant={hasFarmerEntries ? "success" : "muted"}>
            {hasOnlySample
              ? copy.common.sampleData
              : hasFarmerEntries
              ? language === "te" ? "రైతు నమోదు & నమూనా" : "Includes your entries"
              : language === "te" ? "నమోదులు లేవు" : "No entries"}
          </Badge>
        </div>
      </div>

      {/* Simple clean list (no spreadsheet clutter) */}
      <div className="rounded-3xl border border-border bg-card p-5 sm:p-6 space-y-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">{language === "te" ? "ఇటీవలి నమోదులు" : "Recent Notes"}</h2>
          {entries.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() =>
                downloadTextFile(
                  "agrisphere-money.csv",
                  financeService.exportCsv(entries),
                  "text/csv;charset=utf-8;"
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
          )}
        </div>
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {language === "te" ? "ఇంకా నమోదులు లేవు." : "No entries yet."}
          </p>
        ) : (
          <div className="divide-y divide-border/70">
            {entries.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-foreground truncate">{entry.description}</div>
                  <div className="text-xs text-muted-foreground">{formatDateShort(entry.date)}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`font-bold text-sm tabular-nums ${entry.type === "revenue" ? "text-forest-700" : "text-amber-800"}`}>
                    {entry.type === "revenue" ? "+" : "−"}{formatINR(entry.amountInr)}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={async () => {
                      await financeService.deleteEntry(entry.id);
                      ledgerState.setData(await financeService.listEntries(selectedFarm?.id));
                    }}
                    aria-label="Delete"
                  >
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
