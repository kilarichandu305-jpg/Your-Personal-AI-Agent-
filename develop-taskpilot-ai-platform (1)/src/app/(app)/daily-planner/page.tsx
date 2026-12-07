"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  CalendarClock,
  Sparkles,
  Loader2,
  CheckCircle2,
  Circle,
  Coffee,
  Brain,
  Zap,
  BookOpenCheck,
  Lightbulb,
  AlertTriangle,
  Clock,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import type { DailyPlanBlock } from "@/db/schema";
import type { AiStatusInfo } from "@/lib/ai";
import { cn, formatMinutes } from "@/lib/utils";
import { AiModeBadge, DemoModeBanner } from "@/components/ai-mode-badge";
import { CategoryBadge, DueBadge, PriorityBadge } from "@/components/task-badges";
import { useToast } from "@/components/toast-provider";
import type { EditableTask } from "@/components/task-modal";

interface DailyPlanData {
  id: string;
  planDate: string;
  summary: string;
  focusTip: string;
  energyPeak: string;
  focusNote: string;
  usedAiMode: "live" | "demo";
  createdAt: string;
  blocks: Array<DailyPlanBlock & { taskCompleted?: boolean }>;
}

export default function DailyPlannerPage() {
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState(
    format(new Date(), "yyyy-MM-dd")
  );
  const [focusNote, setFocusNote] = useState("");
  const [plan, setPlan] = useState<DailyPlanData | null>(null);
  const [pendingTasks, setPendingTasks] = useState<EditableTask[]>([]);
  const [counts, setCounts] = useState({
    pending: 0,
    overdue: 0,
    dueToday: 0,
    highPriority: 0,
  });
  const [aiStatus, setAiStatus] = useState<AiStatusInfo>({
    configured: false,
    mode: "demo",
    provider: "Demo Mode",
    model: "deterministic-planner-v1",
    label: "Demo Mode",
  });
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadPlanner = useCallback(
    async (dateStr: string, silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/ai/daily-planner?date=${dateStr}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not load daily planner.");
          return;
        }
        setPlan(data.plan || null);
        if (data.plan?.focusNote) setFocusNote(data.plan.focusNote);
        setCounts(
          data.taskCounts || {
            pending: 0,
            overdue: 0,
            dueToday: 0,
            highPriority: 0,
          }
        );
        setPendingTasks(data.pendingTasks || []);
        if (data.aiStatus) setAiStatus(data.aiStatus);
      } catch {
        setError("Network error while loading daily planner.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    fetch(`/api/ai/daily-planner?date=${selectedDate}`, { cache: "no-store" })
      .then(async (res) => ({ ok: res.ok, data: await res.json() }))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok) {
          setError(data.error || "Could not load daily planner.");
          return;
        }
        setError(null);
        setPlan(data.plan || null);
        if (data.plan?.focusNote) setFocusNote(data.plan.focusNote);
        setCounts(
          data.taskCounts || {
            pending: 0,
            overdue: 0,
            dueToday: 0,
            highPriority: 0,
          }
        );
        setPendingTasks(data.pendingTasks || []);
        if (data.aiStatus) setAiStatus(data.aiStatus);
      })
      .catch(() => {
        if (active) setError("Network error while loading daily planner.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedDate]);

  useEffect(() => {
    const onChange = () => loadPlanner(selectedDate, true);
    window.addEventListener("taskpilot:tasks-changed", onChange);
    return () => window.removeEventListener("taskpilot:tasks-changed", onChange);
  }, [selectedDate, loadPlanner]);

  async function handleGenerateSchedule(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/ai/daily-planner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planDate: selectedDate,
          focusNote: focusNote.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to generate daily plan.");
        return;
      }
      setPlan(data.plan);
      setNotice(data.notice || null);
      toast({
        title: "AI Daily Schedule Ready!",
        description: `Built ${data.plan.blocks.length} optimized time blocks for ${selectedDate}.`,
        variant: "ai",
      });
    } catch {
      setError("Network error while generating schedule.");
    } finally {
      setGenerating(false);
    }
  }

  async function toggleLinkedTask(
    taskId: string,
    currentlyCompleted: boolean,
    title: string
  ) {
    setTogglingId(taskId);
    const nextStatus = currentlyCompleted ? "pending" : "completed";
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        toast({ title: "Could not update task", variant: "error" });
        return;
      }
      setPlan((prev) =>
        prev
          ? {
              ...prev,
              blocks: prev.blocks.map((b) =>
                b.taskId === taskId
                  ? { ...b, taskCompleted: nextStatus === "completed" }
                  : b
              ),
            }
          : null
      );
      toast({
        title: nextStatus === "completed" ? "Block completed!" : "Task reopened",
        description: title,
        variant: nextStatus === "completed" ? "success" : "info",
      });
      window.dispatchEvent(new CustomEvent("taskpilot:tasks-changed"));
    } finally {
      setTogglingId(null);
    }
  }

  function getBlockMeta(type: DailyPlanBlock["type"]) {
    switch (type) {
      case "deep_work":
        return {
          label: "Deep Work",
          icon: Brain,
          style:
            "border-blue-400/30 bg-gradient-to-r from-blue-600/15 via-indigo-600/12 to-violet-600/15",
          badge: "bg-blue-500/20 text-sky-200 border-sky-400/30",
        };
      case "quick_win":
        return {
          label: "Quick Win",
          icon: Zap,
          style:
            "border-violet-400/25 bg-gradient-to-r from-violet-600/14 to-fuchsia-600/10",
          badge: "bg-violet-500/20 text-violet-200 border-violet-400/30",
        };
      case "break":
        return {
          label: "Recharge",
          icon: Coffee,
          style: "border-emerald-400/20 bg-emerald-500/[0.06]",
          badge: "bg-emerald-500/15 text-emerald-200 border-emerald-400/25",
        };
      default:
        return {
          label: "Review",
          icon: BookOpenCheck,
          style: "border-indigo-400/20 bg-indigo-500/[0.08]",
          badge: "bg-indigo-500/20 text-indigo-200 border-indigo-400/25",
        };
    }
  }

  const totalFocusMins = plan
    ? plan.blocks
        .filter((b) => b.type !== "break")
        .reduce((acc, b) => acc + (b.durationMinutes || 30), 0)
    : 0;

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-white">
            AI Daily Planner
          </h2>
          <p className="mt-0.5 text-sm text-slate-400">
            Intelligent schedule optimizer based on your pending tasks,
            deadlines, and priority weights.
          </p>
        </div>
        <AiModeBadge
          mode={plan?.usedAiMode === "live" ? "live" : aiStatus.mode}
          model={aiStatus.model}
        />
      </div>

      <DemoModeBanner mode={aiStatus.mode} notice={notice} />

      {/* Quick Workload Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Pending Analyzed", value: counts.pending, tone: "text-white" },
          {
            label: "Overdue Risk",
            value: counts.overdue,
            tone: counts.overdue > 0 ? "text-rose-300" : "text-emerald-300",
          },
          { label: "Due Today", value: counts.dueToday, tone: "text-sky-300" },
          {
            label: "High Priority",
            value: counts.highPriority,
            tone: "text-violet-300",
          },
        ].map((item) => (
          <div
            key={item.label}
            className="glass-card rounded-2xl px-4 py-3.5"
          >
            <p className="text-[11px] font-medium text-slate-400">
              {item.label}
            </p>
            <p className={cn("mt-1 font-display text-2xl font-bold", item.tone)}>
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Controls Bar */}
      <form
        onSubmit={handleGenerateSchedule}
        className="glass-panel grid grid-cols-1 items-end gap-4 rounded-3xl p-5 md:grid-cols-12"
      >
        <div className="md:col-span-3">
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            Schedule Date
          </label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>
        <div className="md:col-span-6">
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            Daily Constraints / Energy Note{" "}
            <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input
            type="text"
            maxLength={300}
            value={focusNote}
            onChange={(e) => setFocusNote(e.target.value)}
            placeholder="e.g., Lecture 2–4 PM, prioritize overdue tasks before noon..."
            className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>
        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={generating}
            className="btn-electric flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : plan ? (
              <RefreshCw className="h-4 w-4" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {generating
              ? "Optimizing..."
              : plan
              ? "Regenerate Plan"
              : "Generate Plan"}
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-2xl border border-rose-500/35 bg-rose-500/12 p-4 text-xs font-medium text-rose-200">
          <AlertTriangle className="mr-1.5 inline h-4 w-4" />
          {error}
        </div>
      )}

      {/* Main Split: Time-Blocked Schedule + Right Priority Coach */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {loading || generating ? (
            <div className="glass-card space-y-3 rounded-3xl p-6">
              {generating && (
                <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-sky-300">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Scoring deadlines, urgency weights &amp; optimal break spacing...
                </div>
              )}
              {[1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className="ai-shimmer h-20 rounded-2xl border border-white/[0.06]"
                />
              ))}
            </div>
          ) : plan ? (
            <div className="glass-card space-y-5 rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-sky-200">
                      {plan.planDate}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="h-3 w-3" />
                      {formatMinutes(totalFocusMins)} productive time scheduled
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-200">
                    {plan.summary}
                  </p>
                </div>
              </div>

              {/* Vertical Timeline */}
              <div className="relative space-y-3 pl-1">
                {plan.blocks.map((blk) => {
                  const meta = getBlockMeta(blk.type);
                  const Icon = meta.icon;
                  const done = Boolean(blk.taskCompleted);
                  const isBusy = Boolean(blk.taskId && togglingId === blk.taskId);

                  return (
                    <div
                      key={blk.id}
                      className={cn(
                        "relative flex flex-col gap-3 rounded-2xl border p-4 transition sm:flex-row sm:items-start",
                        done
                          ? "border-emerald-500/25 bg-emerald-500/[0.04] opacity-75"
                          : meta.style
                      )}
                    >
                      {/* Clock Column */}
                      <div className="flex shrink-0 items-center justify-between gap-2 sm:w-28 sm:flex-col sm:items-start">
                        <div className="rounded-xl border border-white/12 bg-black/35 px-2.5 py-1.5 font-mono text-xs font-bold text-white">
                          {blk.startTime} – {blk.endTime}
                        </div>
                        <span className="text-[11px] font-medium text-slate-400">
                          {blk.durationMinutes} min
                        </span>
                      </div>

                      {/* Content Column */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                              meta.badge
                            )}
                          >
                            <Icon className="h-3 w-3" />
                            {meta.label}
                          </span>
                          <CategoryBadge category={blk.category} />
                          {blk.type !== "break" && blk.type !== "review" && (
                            <PriorityBadge priority={blk.priority} />
                          )}
                        </div>

                        <h3
                          className={cn(
                            "mt-2 font-display text-sm font-bold",
                            done ? "text-slate-400 line-through" : "text-white"
                          )}
                        >
                          {blk.title}
                        </h3>
                        {blk.description && (
                          <p className="mt-1 text-xs leading-relaxed text-slate-300">
                            {blk.description}
                          </p>
                        )}
                        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-sky-200/80">
                          <Sparkles className="h-3 w-3 shrink-0 text-violet-300" />
                          <span>{blk.reason}</span>
                        </p>
                      </div>

                      {/* Direct completion check if linked to DB task */}
                      {blk.taskId && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            toggleLinkedTask(blk.taskId!, done, blk.title)
                          }
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border px-3 py-1.5 text-xs font-semibold transition",
                            done
                              ? "border-emerald-400/35 bg-emerald-500/20 text-emerald-200"
                              : "border-white/15 bg-black/25 text-slate-200 hover:border-emerald-400/45 hover:bg-emerald-500/15 hover:text-emerald-200"
                          )}
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : done ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <Circle className="h-3.5 w-3.5" />
                          )}
                          {done ? "Done" : "Mark Done"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="glass-card rounded-3xl p-12 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-400/25 bg-sky-500/15 text-sky-300">
                <CalendarClock className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-white">
                No schedule saved for {selectedDate}
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
                Click <strong className="text-white">Generate Plan</strong> above
                to analyze your {counts.pending} pending task
                {counts.pending === 1 ? "" : "s"} and create a smart time-blocked
                schedule with built-in breaks.
              </p>
            </div>
          )}
        </div>

        {/* Right Side: Coaching & Pending Queue */}
        <div className="space-y-4 lg:col-span-4">
          {plan && (
            <div className="glass-card rounded-3xl border-violet-400/25 bg-gradient-to-br from-blue-600/12 to-violet-600/18 p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-violet-200">
                <Lightbulb className="h-4 w-4 text-amber-300" />
                Daily Productivity Coach
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-200">
                {plan.focusTip}
              </p>
              <div className="mt-4 rounded-xl border border-white/10 bg-black/25 px-3 py-2.5">
                <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Peak Focus Window
                </p>
                <p className="mt-0.5 text-xs font-bold text-sky-200">
                  {plan.energyPeak}
                </p>
              </div>
            </div>
          )}

          <div className="glass-card rounded-3xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-white">
                Pending Pool ({counts.pending})
              </h3>
              <Link
                href="/tasks"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300 hover:text-sky-200"
              >
                Edit list
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {pendingTasks.length === 0 ? (
              <p className="text-xs text-slate-400">
                All tasks are complete! Add tasks or run AI Goal Generator to fill
                your schedule.
              </p>
            ) : (
              <div className="space-y-2">
                {pendingTasks.slice(0, 6).map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3"
                  >
                    <p className="truncate text-xs font-semibold text-slate-100">
                      {t.title}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <PriorityBadge priority={t.priority} />
                      <DueBadge dueDate={t.dueDate} status={t.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <p className="mt-4 text-[11px] text-slate-400">
              Tip: Adjust your daily working hours &amp; sprint length anytime in{" "}
              <Link href="/profile" className="text-sky-300 hover:underline">
                Profile settings
              </Link>
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
