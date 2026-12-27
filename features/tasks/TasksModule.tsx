"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Plus,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsyncData, useFarmContext, useVoice } from "@/hooks";
import { generateEarlyWarnings } from "@/lib/agronomy/earlyWarning";
import { formatDateShort } from "@/lib/format";
import { getCopy } from "@/lib/i18n";
import { referenceDataService, soilService } from "@/services";
import { FarmActivity } from "@/types";

type TaskFilter = "all" | "pending" | "overdue" | "completed";

export function TasksModule() {
  const { selectedFarm, activities, language, addActivity, toggleActivityStatus } = useFarmContext();
  const isTe = language === "te";
  const copy = getCopy(language);
  const voice = useVoice(language);

  const weatherState = useAsyncData(
    () =>
      selectedFarm
        ? referenceDataService.getWeatherSnapshot(
            `${selectedFarm.district}, ${selectedFarm.state}`,
            selectedFarm.center
          )
        : Promise.resolve(null),
    [selectedFarm?.id, selectedFarm?.center.lat, selectedFarm?.center.lng]
  );

  const soilState = useAsyncData(
    () => (selectedFarm ? soilService.listSoilTests(selectedFarm.id) : Promise.resolve([])),
    [selectedFarm?.id]
  );

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<FarmActivity["category"]>("Inspection");
  const [priority, setPriority] = useState<FarmActivity["priority"]>("Medium");
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [filter, setFilter] = useState<TaskFilter>("all");

  const todayIso = new Date().toISOString().slice(0, 10);

  const farmTasks = useMemo(
    () => activities.filter((a) => !selectedFarm || a.farmId === selectedFarm.id),
    [activities, selectedFarm]
  );

  const filteredTasks = useMemo(() => {
    return farmTasks.filter((t) => {
      if (filter === "completed") return t.status === "Completed";
      if (filter === "pending") return t.status !== "Completed";
      if (filter === "overdue") return t.status !== "Completed" && t.dueDate < todayIso;
      return true;
    });
  }, [farmTasks, filter, todayIso]);

  // Deterministic alert-derived task suggestions with duplicate prevention!
  const smartSuggestions = useMemo(() => {
    if (!selectedFarm) return [];
    const list: {
      key: string;
      title: string;
      reason: string;
      category: FarmActivity["category"];
      priority: FarmActivity["priority"];
      dueDate: string;
      source: string;
    }[] = [];

    const existingTitles = new Set(
      farmTasks
        .filter((t) => t.status !== "Completed")
        .map((t) => t.title.trim().toLowerCase())
    );

    if (weatherState.data) {
      const warnings = generateEarlyWarnings({
        weather: weatherState.data,
        cropName: selectedFarm.primaryCrop,
        growthStage: selectedFarm.growthStage,
        areaAcres: Math.max(selectedFarm.totalAreaAcres, 1),
        irrigationMethod: selectedFarm.primaryIrrigation,
      });
      for (const w of warnings.slice(0, 3)) {
        const t = isTe ? w.titleTe : w.titleEn;
        if (existingTitles.has(t.trim().toLowerCase())) continue;
        list.push({
          key: `warn_${w.id}`,
          title: t,
          reason: isTe ? w.actionTe : w.actionEn,
          category: w.category === "water_stress" ? "Irrigation" : "Inspection",
          priority: w.severity === "high" ? "High" : "Medium",
          dueDate: todayIso,
          source: w.source,
        });
      }
    }

    if ((soilState.data ?? []).length === 0) {
      const soilTitle = isTe
        ? "మట్టి పరీక్ష కార్డ్ (NPK & pH) నమోదు చేయండి"
        : "Record Soil Health Card (NPK & pH) test";
      if (!existingTitles.has(soilTitle.trim().toLowerCase())) {
        list.push({
          key: "missing_soil",
          title: soilTitle,
          reason: "No physical lab soil test is linked to this farm yet.",
          category: "Fertilization",
          priority: "Medium",
          dueDate: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10),
          source: "Farm Profile",
        });
      }
    }

    return list;
  }, [selectedFarm, weatherState.data, soilState.data, farmTasks, isTe, todayIso]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFarm || !title.trim()) return;
    await addActivity({
      farmId: selectedFarm.id,
      title: title.trim(),
      category,
      dueDate,
      status: "Scheduled",
      priority,
    });
    setTitle("");
  }

  async function acceptSuggestion(s: (typeof smartSuggestions)[number]) {
    if (!selectedFarm) return;
    await addActivity({
      farmId: selectedFarm.id,
      title: s.title,
      category: s.category,
      dueDate: s.dueDate,
      status: "Scheduled",
      priority: s.priority,
    });
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            {isTe ? "పొలం పనులు & అలర్ట్స్" : "Farm Tasks & Action Alerts"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {isTe
              ? "వాతావరణం, నీరు, మట్టి మరియు పంట ఆరోగ్యం నుండి వచ్చే సూచనలను పనులుగా మార్చుకోండి."
              : "Operational layer connecting alerts from weather, irrigation, soil, and crop health to real farm tasks."}
          </p>
        </div>
        <Badge variant="secondary">
          {farmTasks.filter((t) => t.status !== "Completed").length} open
        </Badge>
      </div>

      {/* Smart Suggestions derived from real farm/weather signals (never auto-completed, deduped) */}
      {smartSuggestions.length > 0 && (
        <section className="rounded-3xl border border-amber-200 bg-amber-50/75 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-950">
            <Sparkles className="h-4 w-4 text-amber-700" />
            {isTe ? "సూచించిన చర్యలు (అసలు డేటా ఆధారంగా)" : "Suggested Tasks from Active Farm Alerts"}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {smartSuggestions.map((s) => (
              <div key={s.key} className="rounded-2xl border border-amber-200/80 bg-white p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={s.priority === "High" ? "danger" : "warning"}>{s.priority}</Badge>
                  <span className="text-[10px] text-muted-foreground">{s.source}</span>
                </div>
                <div className="text-sm font-bold text-foreground">{s.title}</div>
                <p className="text-xs text-muted-foreground leading-snug">{s.reason}</p>
                <Button size="sm" variant="secondary" className="rounded-full text-xs font-bold" onClick={() => void acceptSuggestion(s)}>
                  <Plus className="h-3.5 w-3.5" />
                  {isTe ? "పనిగా జోడించు" : "Accept as Task"}
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Manual Task Form */}
      <form onSubmit={handleAdd} className="rounded-3xl border border-border bg-card p-5 shadow-sm grid grid-cols-1 sm:grid-cols-12 gap-3">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={isTe ? "కొత్త పని రాయండి..." : "Add a farm task..."}
          className="sm:col-span-5"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as FarmActivity["category"])}
          className="h-9 rounded-md border border-input bg-card px-2.5 text-sm sm:col-span-2"
        >
          <option value="Inspection">Check</option>
          <option value="Irrigation">Watering</option>
          <option value="Fertilization">Nutrients</option>
          <option value="Pest Control">Pests</option>
          <option value="Harvest">Harvest</option>
        </select>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as FarmActivity["priority"])}
          className="h-9 rounded-md border border-input bg-card px-2.5 text-sm sm:col-span-2"
        >
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
        <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="sm:col-span-2" />
        <Button type="submit" className="rounded-full font-bold sm:col-span-1">
          <Plus className="h-4 w-4" />
        </Button>
      </form>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(["all", "pending", "overdue", "completed"] as TaskFilter[]).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-full border px-3.5 py-1 text-xs font-bold capitalize transition ${
              filter === f
                ? "border-forest-800 bg-forest-800 text-white"
                : "border-border bg-card text-foreground hover:bg-emerald-50"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Task List */}
      <div className="space-y-2.5">
        {filteredTasks.length === 0 ? (
          <p className="text-sm text-muted-foreground rounded-2xl border border-dashed border-border p-6 text-center">
            No tasks match this filter.
          </p>
        ) : (
          filteredTasks.map((task) => {
            const done = task.status === "Completed";
            const overdue = !done && task.dueDate < todayIso;
            const playing = voice.speakingId === task.id && voice.isSpeaking;
            return (
              <div
                key={task.id}
                className={`rounded-2xl border p-4 flex items-center justify-between gap-3 transition ${
                  done
                    ? "bg-muted/40 border-border/60 opacity-75"
                    : overdue
                    ? "bg-amber-50/70 border-amber-300"
                    : "bg-card border-border"
                }`}
              >
                <button
                  type="button"
                  onClick={() => void toggleActivityStatus(task.id)}
                  className="flex items-start gap-3 text-left flex-1 min-w-0"
                >
                  {done ? (
                    <CheckCircle2 className="h-6 w-6 text-forest-700 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="h-6 w-6 text-muted-foreground shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className={`text-sm font-bold ${done ? "line-through text-muted-foreground" : "text-foreground"}`}>
                      {task.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-muted-foreground">
                      <Badge variant="outline">{task.category}</Badge>
                      <Badge variant={task.priority === "High" ? "danger" : "secondary"}>{task.priority}</Badge>
                      <span>{formatDateShort(task.dueDate)}</span>
                      {overdue && (
                        <span className="inline-flex items-center gap-1 text-amber-800 font-bold">
                          <AlertTriangle className="h-3 w-3" /> Overdue
                        </span>
                      )}
                    </div>
                  </div>
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => voice.speak(task.title, task.id)}
                  aria-label={copy.common.listen}
                >
                  {playing ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </Button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
