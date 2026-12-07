"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Target,
  Loader2,
  CheckSquare,
  Square,
  PlusCircle,
  CheckCircle2,
  Trash2,
  Calendar,
  Clock,
  Lightbulb,
  History,
  ArrowRight,
  Wand2,
} from "lucide-react";
import { format } from "date-fns";
import type { GeneratedTaskItem } from "@/db/schema";
import type { AiStatusInfo } from "@/lib/ai";
import { cn, formatMinutes, TASK_CATEGORIES } from "@/lib/utils";
import { AiModeBadge, DemoModeBanner } from "@/components/ai-mode-badge";
import { useToast } from "@/components/toast-provider";

interface SavedGoalPlan {
  id: string;
  goalPrompt: string;
  timeframeDays: number;
  summary: string;
  strategyTips: string[];
  generatedTasks: GeneratedTaskItem[];
  addedCount: number;
  usedAiMode: "live" | "demo";
  createdAt: string;
}

const EXAMPLE_GOALS = [
  {
    label: "15-Day Exam Prep",
    days: 15,
    hours: 4,
    prompt: "I want to prepare for my semester examinations in 15 days.",
  },
  {
    label: "Hackathon AI MVP",
    days: 7,
    hours: 5,
    prompt: "Build and deploy a full-stack Agentic AI hackathon MVP with pitch deck in 7 days.",
  },
  {
    label: "Internship Interview Sprint",
    days: 21,
    hours: 3,
    prompt: "Prepare for software engineering internship interviews (DSA, system design & resume) in 21 days.",
  },
  {
    label: "Research Paper Draft",
    days: 12,
    hours: 2.5,
    prompt: "Write, review, and finalize my capstone research paper in 12 days.",
  },
];

const LOADING_STAGES = [
  "Understanding your goal scope & constraints...",
  "Breaking objective into phased milestones...",
  "Assigning smart priorities & realistic deadlines...",
  "Polishing actionable descriptions & focus estimates...",
];

export default function GoalGeneratorPage() {
  const { toast } = useToast();

  const [goalPrompt, setGoalPrompt] = useState(
    "I want to prepare for my semester examinations in 15 days."
  );
  const [timeframeDays, setTimeframeDays] = useState(15);
  const [focusHours, setFocusHours] = useState(3.5);

  const [aiStatus, setAiStatus] = useState<AiStatusInfo>({
    configured: false,
    mode: "demo",
    provider: "Demo Mode",
    model: "deterministic-planner-v1",
    label: "Demo Mode",
  });
  const [notice, setNotice] = useState<string | null>(null);

  const [plans, setPlans] = useState<SavedGoalPlan[]>([]);
  const [activePlan, setActivePlan] = useState<SavedGoalPlan | null>(null);
  const [editableTasks, setEditableTasks] = useState<GeneratedTaskItem[]>([]);

  const [loadingHistory, setLoadingHistory] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [loadingStageIdx, setLoadingStageIdx] = useState(0);
  const [addingTasks, setAddingTasks] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/ai/goal-to-tasks", { cache: "no-store" })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.aiStatus) setAiStatus(data.aiStatus);
        const list: SavedGoalPlan[] = data.plans || [];
        setPlans(list);
        if (list.length > 0) {
          setActivePlan(list[0]);
          setEditableTasks(
            list[0].generatedTasks.map((t) => ({
              ...t,
              selected: !t.addedToDashboard,
            }))
          );
        }
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!generating) return;
    const id = setInterval(() => {
      setLoadingStageIdx((i) => (i + 1) % LOADING_STAGES.length);
    }, 1100);
    return () => clearInterval(id);
  }, [generating]);

  function selectPlanFromHistory(plan: SavedGoalPlan) {
    setActivePlan(plan);
    setEditableTasks(
      plan.generatedTasks.map((t) => ({
        ...t,
        selected: !t.addedToDashboard,
      }))
    );
    setNotice(null);
    setError(null);
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (goalPrompt.trim().length < 6) {
      setError("Please describe your goal with at least 6 characters.");
      return;
    }

    setLoadingStageIdx(0);
    setGenerating(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/ai/goal-to-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalPrompt: goalPrompt.trim(),
          timeframeDays: Number(timeframeDays) || 15,
          focusHoursPerDay: Number(focusHours) || 3,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not generate goal plan.");
        return;
      }

      const plan: SavedGoalPlan = data.plan;
      setPlans((prev) => [plan, ...prev]);
      setActivePlan(plan);
      setEditableTasks(
        plan.generatedTasks.map((t) => ({ ...t, selected: true }))
      );
      setNotice(data.notice || null);
      toast({
        title: "AI Goal Plan Generated!",
        description: `Created ${plan.generatedTasks.length} actionable tasks across ${plan.timeframeDays} days.`,
        variant: "ai",
      });
    } catch {
      setError("Network error while calling AI Goal Generator.");
    } finally {
      setGenerating(false);
    }
  }

  function updateTaskField(
    id: string,
    patch: Partial<GeneratedTaskItem>
  ) {
    setEditableTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch } : t))
    );
  }

  function toggleSelectAll() {
    const selectable = editableTasks.filter((t) => !t.addedToDashboard);
    const allSelected = selectable.every((t) => t.selected);
    setEditableTasks((prev) =>
      prev.map((t) =>
        t.addedToDashboard ? t : { ...t, selected: !allSelected }
      )
    );
  }

  async function handleAddSelected() {
    if (!activePlan) return;
    const toAdd = editableTasks.filter((t) => t.selected && !t.addedToDashboard);
    if (toAdd.length === 0) {
      toast({
        title: "No new tasks selected",
        description: "Check at least one unimported task to add to your dashboard.",
        variant: "info",
      });
      return;
    }

    setAddingTasks(true);
    try {
      const res = await fetch("/api/tasks/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalPlanId: activePlan.id,
          source: "ai_goal",
          tasks: toAdd.map((t) => ({
            id: t.id,
            title: t.title,
            description: t.description,
            priority: t.priority,
            category: t.category,
            dueDate: t.dueDate,
            estimatedMinutes: t.estimatedMinutes,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Import failed",
          description: data.error || "Please retry.",
          variant: "error",
        });
        return;
      }

      const addedSet = new Set(toAdd.map((t) => t.id));
      const updatedTasks = editableTasks.map((t) =>
        addedSet.has(t.id)
          ? { ...t, addedToDashboard: true, selected: false }
          : t
      );
      setEditableTasks(updatedTasks);

      const newAddedCount = updatedTasks.filter((t) => t.addedToDashboard).length;
      const updatedPlan = {
        ...activePlan,
        generatedTasks: updatedTasks,
        addedCount: newAddedCount,
      };
      setActivePlan(updatedPlan);
      setPlans((prev) =>
        prev.map((p) => (p.id === updatedPlan.id ? updatedPlan : p))
      );

      window.dispatchEvent(new CustomEvent("taskpilot:tasks-changed"));
      toast({
        title: `Added ${data.addedCount} tasks to Dashboard!`,
        description: "Your KPIs, analytics, and Daily Planner are now updated.",
        variant: "success",
      });
    } catch {
      toast({ title: "Network error while adding tasks", variant: "error" });
    } finally {
      setAddingTasks(false);
    }
  }

  async function handleDeletePlan(planId: string) {
    try {
      const res = await fetch(`/api/ai/goal-to-tasks/${planId}`, {
        method: "DELETE",
      });
      if (!res.ok) return;
      const remaining = plans.filter((p) => p.id !== planId);
      setPlans(remaining);
      if (activePlan?.id === planId) {
        const next = remaining[0] || null;
        setActivePlan(next);
        setEditableTasks(
          next
            ? next.generatedTasks.map((t) => ({
                ...t,
                selected: !t.addedToDashboard,
              }))
            : []
        );
      }
      toast({ title: "Goal plan removed", variant: "info" });
    } catch {
      toast({ title: "Could not delete plan", variant: "error" });
    }
  }

  const selectedCount = editableTasks.filter(
    (t) => t.selected && !t.addedToDashboard
  ).length;
  const remainingUnadded = editableTasks.filter(
    (t) => !t.addedToDashboard
  ).length;

  return (
    <div className="animate-fade-up space-y-6">
      {/* Top Status Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-white">
            AI Goal-to-Task Generator
          </h2>
          <p className="mt-0.5 text-sm text-slate-400">
            Enter any major objective — TaskPilot AI breaks it into a phased,
            deadline-ready task plan.
          </p>
        </div>
        <AiModeBadge
          mode={activePlan?.usedAiMode === "live" ? "live" : aiStatus.mode}
          model={aiStatus.model}
        />
      </div>

      <DemoModeBanner mode={aiStatus.mode} notice={notice} />

      {/* Main Prompt Composer Card */}
      <form
        onSubmit={handleGenerate}
        className="glass-panel relative overflow-hidden rounded-3xl border border-violet-400/20 p-5 sm:p-7"
      >
        <div className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/70 to-transparent" />

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="goal-prompt"
            className="flex items-center gap-2 text-xs font-bold tracking-wide text-sky-200 uppercase"
          >
            <Wand2 className="h-3.5 w-3.5 text-violet-300" />
            Describe Your Goal
          </label>
          <span className="text-[11px] text-slate-400">
            {goalPrompt.length}/600
          </span>
        </div>

        <textarea
          id="goal-prompt"
          rows={3}
          maxLength={600}
          value={goalPrompt}
          onChange={(e) => setGoalPrompt(e.target.value)}
          placeholder="Example: I want to prepare for my semester examinations in 15 days."
          className="glass-input w-full resize-none rounded-2xl px-4 py-3.5 text-sm leading-relaxed sm:text-base"
        />

        {/* Quick Example Chips */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-slate-400">Try:</span>
          {EXAMPLE_GOALS.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => {
                setGoalPrompt(ex.prompt);
                setTimeframeDays(ex.days);
                setFocusHours(ex.hours);
              }}
              className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-slate-300 transition hover:border-violet-400/45 hover:bg-violet-500/15 hover:text-white"
            >
              {ex.label}
            </button>
          ))}
        </div>

        {/* Timeframe + Focus Budget + CTA */}
        <div className="mt-5 grid grid-cols-1 items-end gap-4 border-t border-white/[0.08] pt-5 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-sky-400" />
                Target Timeframe
              </span>
              <span className="font-mono text-sky-300">{timeframeDays} days</span>
            </label>
            <input
              type="range"
              min={1}
              max={60}
              value={timeframeDays}
              onChange={(e) => setTimeframeDays(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-white/10 accent-violet-500"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-violet-400" />
                Daily Focus Budget
              </span>
              <span className="font-mono text-violet-300">{focusHours} hrs/day</span>
            </label>
            <input
              type="range"
              min={1}
              max={10}
              step={0.5}
              value={focusHours}
              onChange={(e) => setFocusHours(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-white/10 accent-blue-500"
            />
          </div>

          <div className="sm:col-span-4">
            <button
              type="submit"
              disabled={generating}
              className="btn-electric flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold"
            >
              {generating ? (
                <Loader2 className="h-4.5 w-4.5 animate-spin" />
              ) : (
                <Sparkles className="h-4.5 w-4.5" />
              )}
              {generating ? "Generating Plan..." : "Generate AI Action Plan"}
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-2.5 text-xs font-medium text-rose-200">
            {error}
          </div>
        )}
      </form>

      {/* Main Output + Saved History Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Generated Plan Workspace */}
        <div className="lg:col-span-8">
          {generating ? (
            <div className="glass-card rounded-3xl p-10 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600/30 to-violet-600/30 text-sky-300">
                <Loader2 className="h-7 w-7 animate-spin" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-white">
                TaskPilot AI is crafting your roadmap
              </h3>
              <p className="mt-1.5 text-sm text-sky-200">
                {LOADING_STAGES[loadingStageIdx]}
              </p>
              <div className="mt-6 space-y-2.5">
                {[1, 2, 3].map((k) => (
                  <div
                    key={k}
                    className="ai-shimmer h-14 rounded-2xl border border-white/[0.07]"
                  />
                ))}
              </div>
            </div>
          ) : activePlan ? (
            <div className="glass-card space-y-5 rounded-3xl p-5 sm:p-6">
              {/* Plan Header */}
              <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-start">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-blue-400/30 bg-blue-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-200">
                      {activePlan.timeframeDays}-Day Roadmap
                    </span>
                    <AiModeBadge
                      mode={activePlan.usedAiMode === "live" ? "live" : "demo"}
                      compact
                    />
                    <span className="text-[11px] text-slate-400">
                      {editableTasks.length} tasks ·{" "}
                      {formatMinutes(
                        editableTasks.reduce(
                          (acc, t) => acc + (t.estimatedMinutes || 45),
                          0
                        )
                      )}{" "}
                      total
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-white">
                    &ldquo;{activePlan.goalPrompt}&rdquo;
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-300">
                    {activePlan.summary}
                  </p>
                </div>
              </div>

              {/* AI Strategy Tips */}
              {activePlan.strategyTips && activePlan.strategyTips.length > 0 && (
                <div className="rounded-2xl border border-violet-400/20 bg-violet-500/[0.06] p-4">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-violet-200">
                    <Lightbulb className="h-3.5 w-3.5 text-amber-300" />
                    Recommended Execution Strategy
                  </p>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-slate-300">
                    {activePlan.strategyTips.map((tip, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Action Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  disabled={remainingUnadded === 0}
                  className="btn-glass inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-40"
                >
                  {selectedCount === remainingUnadded && remainingUnadded > 0 ? (
                    <CheckSquare className="h-4 w-4 text-sky-400" />
                  ) : (
                    <Square className="h-4 w-4 text-slate-400" />
                  )}
                  {remainingUnadded === 0
                    ? "All Tasks Imported"
                    : selectedCount === remainingUnadded
                    ? "Deselect All"
                    : `Select Remaining (${remainingUnadded})`}
                </button>

                <div className="flex items-center gap-2.5">
                  {activePlan.addedCount > 0 && (
                    <Link
                      href="/tasks"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 hover:text-emerald-200"
                    >
                      View in Tasks
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleAddSelected}
                    disabled={addingTasks || selectedCount === 0}
                    className="btn-electric inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold"
                  >
                    {addingTasks ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <PlusCircle className="h-4 w-4" />
                    )}
                    {addingTasks
                      ? "Adding to Dashboard..."
                      : `Add ${selectedCount} Selected to Dashboard`}
                  </button>
                </div>
              </div>

              {/* Editable Task List */}
              <div className="space-y-3">
                {editableTasks.map((task, idx) => {
                  const imported = Boolean(task.addedToDashboard);
                  return (
                    <div
                      key={task.id}
                      className={cn(
                        "rounded-2xl border p-4 transition",
                        imported
                          ? "border-emerald-500/25 bg-emerald-500/[0.04]"
                          : task.selected
                          ? "border-blue-400/35 bg-white/[0.04]"
                          : "border-white/[0.07] bg-white/[0.015] opacity-65"
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          disabled={imported}
                          onClick={() =>
                            updateTaskField(task.id, { selected: !task.selected })
                          }
                          className="mt-1 shrink-0"
                          aria-label={`Select task ${idx + 1}`}
                        >
                          {imported ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                          ) : task.selected ? (
                            <CheckSquare className="h-5 w-5 text-sky-400" />
                          ) : (
                            <Square className="h-5 w-5 text-slate-500" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-semibold tracking-wider text-violet-300 uppercase">
                              {task.phase || `Step ${idx + 1}`} · Day {task.dayOffset}
                            </span>
                            {imported && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" />
                                Added to Dashboard
                              </span>
                            )}
                          </div>

                          <input
                            type="text"
                            disabled={imported}
                            value={task.title}
                            onChange={(e) =>
                              updateTaskField(task.id, { title: e.target.value })
                            }
                            className="w-full rounded-lg border border-transparent bg-transparent px-1 py-0.5 text-sm font-semibold text-white transition focus:border-white/15 focus:bg-black/30 focus:outline-none disabled:opacity-90"
                          />

                          <p className="px-1 text-xs leading-relaxed text-slate-400">
                            {task.description}
                          </p>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <select
                              disabled={imported}
                              value={task.priority}
                              onChange={(e) =>
                                updateTaskField(task.id, {
                                  priority: e.target.value as
                                    | "high"
                                    | "medium"
                                    | "low",
                                })
                              }
                              className="glass-input rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                            >
                              <option value="high">High Priority</option>
                              <option value="medium">Medium Priority</option>
                              <option value="low">Low Priority</option>
                            </select>

                            <select
                              disabled={imported}
                              value={task.category}
                              onChange={(e) =>
                                updateTaskField(task.id, {
                                  category: e.target.value,
                                })
                              }
                              className="glass-input rounded-lg px-2.5 py-1 text-[11px]"
                            >
                              {TASK_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>

                            <input
                              type="date"
                              disabled={imported}
                              value={task.dueDate}
                              onChange={(e) =>
                                updateTaskField(task.id, {
                                  dueDate: e.target.value,
                                })
                              }
                              className="glass-input rounded-lg px-2.5 py-1 text-[11px]"
                            />

                            <span className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[11px] text-slate-300">
                              <Clock className="h-3 w-3 text-slate-400" />
                              {formatMinutes(task.estimatedMinutes)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="glass-card rounded-3xl p-12 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-400/25 bg-violet-500/15 text-violet-300">
                <Target className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-white">
                Ready to break down your first goal
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
                Enter an exam countdown, software build, interview sprint, or
                fitness goal above and click{" "}
                <strong className="text-white">Generate AI Action Plan</strong>.
              </p>
            </div>
          )}
        </div>

        {/* Saved Goal Plans History Column */}
        <div className="lg:col-span-4">
          <div className="glass-card rounded-3xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-white">
                <History className="h-4 w-4 text-sky-400" />
                Saved Goal Plans
              </h3>
              <span className="rounded-full bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-slate-300">
                {plans.length}
              </span>
            </div>

            {loadingHistory ? (
              <div className="space-y-2.5">
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-20 animate-pulse rounded-2xl bg-white/[0.04]"
                  />
                ))}
              </div>
            ) : plans.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-white/10 p-5 text-center text-xs text-slate-400">
                Generated roadmaps will be saved here automatically so you can
                revisit or import tasks anytime.
              </p>
            ) : (
              <div className="space-y-2.5">
                {plans.map((p) => {
                  const isSelected = activePlan?.id === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => selectPlanFromHistory(p)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") selectPlanFromHistory(p);
                      }}
                      className={cn(
                        "group relative cursor-pointer rounded-2xl border p-3.5 transition",
                        isSelected
                          ? "border-blue-400/45 bg-gradient-to-r from-blue-600/18 to-violet-600/18"
                          : "border-white/[0.08] bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-2 text-xs font-semibold text-white">
                          {p.goalPrompt}
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeletePlan(p.id);
                          }}
                          className="shrink-0 rounded-lg p-1 text-slate-500 opacity-100 transition hover:bg-rose-500/15 hover:text-rose-300 sm:opacity-0 sm:group-hover:opacity-100"
                          aria-label="Delete saved plan"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                        <span>
                          {p.timeframeDays}d · {p.generatedTasks.length} steps
                        </span>
                        <span className="text-emerald-300">
                          {p.addedCount}/{p.generatedTasks.length} added
                        </span>
                      </div>
                      <p className="mt-1 text-[10px] text-slate-500">
                        {format(new Date(p.createdAt), "MMM d, h:mm a")}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
