"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  Plus,
  CheckCircle2,
  Circle,
  Clock,
  AlertTriangle,
  ListTodo,
  TrendingUp,
  Flame,
  Sparkles,
  CalendarClock,
  Target,
  ArrowRight,
  MessageSquareText,
  Pencil,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { format } from "date-fns";
import type { SafeUser } from "@/lib/auth";
import type { AiStatusInfo } from "@/lib/ai";
import type { DashboardStats } from "@/lib/analytics";
import type { DailyPlanBlock } from "@/db/schema";
import { cn, formatMinutes } from "@/lib/utils";
import {
  CategoryBadge,
  DueBadge,
  DurationPill,
  PriorityBadge,
  SourceAiPill,
} from "@/components/task-badges";
import { TaskModal, type EditableTask } from "@/components/task-modal";
import { AiModeBadge } from "@/components/ai-mode-badge";
import { useToast } from "@/components/toast-provider";

interface WeeklyPoint {
  label: string;
  fullDate: string;
  completed: number;
  created: number;
  due: number;
  focusHours: number;
  score: number;
}

interface DashboardPayload {
  user: SafeUser;
  aiStatus: AiStatusInfo;
  stats: DashboardStats;
  weeklyChart: WeeklyPoint[];
  focusTasks: EditableTask[];
  completedRecent: EditableTask[];
  todayPlan: {
    id: string;
    summary: string;
    focusTip: string;
    energyPeak: string;
    usedAiMode: string;
    blocks: Array<DailyPlanBlock & { taskCompleted?: boolean }>;
  } | null;
  recentGoals: Array<{
    id: string;
    goalPrompt: string;
    timeframeDays: number;
    addedCount: number;
    createdAt: string;
  }>;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const { toast } = useToast();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<EditableTask | null>(null);
  const [chartMetric, setChartMetric] = useState<"completed" | "score">("completed");

  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to load dashboard.");
        return;
      }
      setData(json);
    } catch {
      setError("Network error while loading dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard", { cache: "no-store" })
      .then(async (res) => ({ ok: res.ok, json: await res.json() }))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) setError(json.error || "Unable to load dashboard.");
        else {
          setError(null);
          setData(json);
        }
      })
      .catch(() => {
        if (active) setError("Network error while loading dashboard data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    const onChange = () => {
      void loadDashboard(true);
    };
    window.addEventListener("taskpilot:tasks-changed", onChange);
    return () => {
      active = false;
      window.removeEventListener("taskpilot:tasks-changed", onChange);
    };
  }, [loadDashboard]);

  async function toggleTaskStatus(taskId: string, currentStatus: "pending" | "completed", title: string) {
    setTogglingId(taskId);
    const nextStatus = currentStatus === "completed" ? "pending" : "completed";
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
      toast({
        title: nextStatus === "completed" ? "Task completed!" : "Task reopened",
        description: title,
        variant: nextStatus === "completed" ? "success" : "info",
      });
      await loadDashboard(true);
      window.dispatchEvent(new CustomEvent("taskpilot:notifications-changed"));
    } catch {
      toast({ title: "Network error", variant: "error" });
    } finally {
      setTogglingId(null);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-32 animate-pulse rounded-3xl border border-white/10 bg-white/[0.04]" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-80 animate-pulse rounded-3xl border border-white/10 bg-white/[0.04] lg:col-span-7" />
          <div className="h-80 animate-pulse rounded-3xl border border-white/10 bg-white/[0.04] lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-rose-400" />
        <h2 className="mt-3 font-display text-lg font-bold text-white">
          Dashboard couldn&apos;t load
        </h2>
        <p className="mt-1 text-sm text-slate-400">{error}</p>
        <button
          type="button"
          onClick={() => loadDashboard()}
          className="btn-electric mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      </div>
    );
  }

  const { user, stats, weeklyChart, focusTasks, todayPlan, aiStatus, recentGoals } =
    data;
  const firstName = user.name.split(" ")[0];

  const kpis = [
    {
      label: "Total Tasks",
      value: stats.totalTasks,
      sub: `${stats.highPriorityPending} high priority active`,
      icon: ListTodo,
      accent: "text-sky-300 bg-sky-500/15 border-sky-400/25",
      href: "/tasks",
    },
    {
      label: "Completed",
      value: stats.completedTasks,
      sub: `${stats.completedToday} finished today`,
      icon: CheckCircle2,
      accent: "text-emerald-300 bg-emerald-500/15 border-emerald-400/25",
      href: "/tasks?status=completed",
    },
    {
      label: "Pending",
      value: stats.pendingTasks,
      sub: `${stats.dueTodayTasks} due today`,
      icon: Clock,
      accent: "text-blue-300 bg-blue-500/15 border-blue-400/25",
      href: "/tasks?status=pending",
    },
    {
      label: "Overdue",
      value: stats.overdueTasks,
      sub: stats.overdueTasks > 0 ? "Needs attention" : "All on schedule",
      icon: AlertTriangle,
      accent:
        stats.overdueTasks > 0
          ? "text-rose-300 bg-rose-500/15 border-rose-400/30"
          : "text-emerald-300 bg-emerald-500/10 border-emerald-400/20",
      href: "/tasks?status=overdue",
    },
  ];

  return (
    <div className="animate-fade-up space-y-6">
      {/* Hero Welcome Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-white/12 bg-gradient-to-r from-blue-600/20 via-indigo-900/35 to-violet-700/25 p-6 shadow-xl shadow-indigo-950/40 backdrop-blur-xl sm:p-7">
        <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-sky-300/60 to-transparent" />
        <div className="pointer-events-none absolute -top-20 -right-12 h-56 w-56 rounded-full bg-violet-500/20 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                {format(new Date(), "EEEE, MMMM d")}
              </span>
              {stats.currentStreakDays > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                  <Flame className="h-3 w-3 text-amber-300" />
                  {stats.currentStreakDays}-day streak
                </span>
              )}
              <AiModeBadge mode={aiStatus.mode} model={aiStatus.model} compact />
            </div>

            <h2 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {getGreeting()}, {firstName}
            </h2>
            <p className="max-w-2xl text-sm text-slate-300">
              {stats.pendingTasks === 0
                ? "You have zero pending tasks right now! Launch the AI Goal Generator to plan your next milestone."
                : stats.overdueTasks > 0
                ? `You have ${stats.overdueTasks} overdue and ${stats.dueTodayTasks} due-today task${
                    stats.dueTodayTasks === 1 ? "" : "s"
                  } (~${formatMinutes(
                    stats.focusMinutesPlannedToday
                  )} planned). Tackle your #1 priority first.`
                : `You're right on track with ${stats.dueTodayTasks} task${
                    stats.dueTodayTasks === 1 ? "" : "s"
                  } due today and ${stats.completedToday}/${user.dailyGoal} daily target completed.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setModalOpen(true);
              }}
              className="btn-electric inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
            >
              <Plus className="h-4 w-4" />
              Quick Add Task
            </button>
            <Link
              href="/goal-generator"
              className="btn-glass inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
            >
              <Sparkles className="h-4 w-4 text-violet-300" />
              AI Goal Plan
            </Link>
          </div>
        </div>
      </section>

      {/* 5 KPI Cards Grid (Total, Completed, Pending, Overdue, Productivity %) */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              href={kpi.href}
              className="glass-card glass-card-hover group rounded-2xl p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">
                  {kpi.label}
                </span>
                <span
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-xl border",
                    kpi.accent
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white">
                {kpi.value}
              </p>
              <p className="mt-1 text-[11px] text-slate-400 group-hover:text-slate-300">
                {kpi.sub}
              </p>
            </Link>
          );
        })}

        {/* Productivity Percentage Featured Card */}
        <Link
          href="/analytics"
          className="glass-card glass-card-hover relative overflow-hidden rounded-2xl border-violet-400/30 bg-gradient-to-br from-blue-600/18 via-indigo-600/14 to-violet-600/22 p-5 sm:col-span-2 lg:col-span-1"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-violet-100">
              Productivity
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-violet-400/30 bg-violet-500/20 text-violet-200">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <p className="font-display text-3xl font-extrabold tracking-tight text-white">
              {stats.productivityPercentage}%
            </p>
            <span className="text-[11px] font-medium text-sky-300">overall</span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 via-blue-400 to-violet-400 transition-all duration-700"
              style={{ width: `${Math.max(4, stats.productivityPercentage)}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-300">
            Daily goal: {stats.completedToday}/{user.dailyGoal} ({stats.dailyGoalProgress}%)
          </p>
        </Link>
      </section>

      {/* Middle Analytics + Today's Schedule Split */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Weekly Productivity Chart */}
        <div className="glass-card flex flex-col rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-white">
                Weekly Productivity Chart
              </h3>
              <p className="text-xs text-slate-400">
                Real-time completion velocity across the past 7 days
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/25 p-1">
              <button
                type="button"
                onClick={() => setChartMetric("completed")}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition",
                  chartMetric === "completed"
                    ? "bg-gradient-to-r from-blue-600 to-violet-600 text-white"
                    : "text-slate-400 hover:text-white"
                )}
              >
                Tasks Done
              </button>
              <button
                type="button"
                onClick={() => setChartMetric("score")}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition",
                  chartMetric === "score"
                    ? "bg-gradient-to-r from-blue-600 to-violet-600 text-white"
                    : "text-slate-400 hover:text-white"
                )}
              >
                Score %
              </button>
            </div>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={weeklyChart}
                margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="dashAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366F1" stopOpacity={0.5} />
                    <stop offset="55%" stopColor="#3B82F6" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#040711" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#94A3B8", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  domain={chartMetric === "score" ? [0, 100] : [0, "auto"]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#080e23",
                    border: "1px solid rgba(255,255,255,0.15)",
                    borderRadius: "14px",
                    fontSize: "12px",
                    color: "#f8fafc",
                    boxShadow: "0 12px 30px rgba(0,0,0,0.5)",
                  }}
                  formatter={(value) =>
                    chartMetric === "score"
                      ? [`${value}%`, "Daily Score"]
                      : [value, "Tasks Completed"]
                  }
                  labelFormatter={(label, payload) =>
                    payload?.[0]?.payload?.fullDate || String(label)
                  }
                />
                <Area
                  type="monotone"
                  dataKey={chartMetric}
                  stroke="#38BDF8"
                  strokeWidth={2.6}
                  fill="url(#dashAreaGrad)"
                  activeDot={{
                    r: 6,
                    fill: "#8B5CF6",
                    stroke: "#E0F2FE",
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-3 text-xs">
            <span className="text-slate-400">
              7-day total:{" "}
              <strong className="text-white">
                {weeklyChart.reduce((s, d) => s + d.completed, 0)} tasks
              </strong>{" "}
              completed
            </span>
            <Link
              href="/analytics"
              className="inline-flex items-center gap-1 font-semibold text-sky-300 transition hover:text-sky-200"
            >
              Full Analytics
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Today's AI Schedule */}
        <div className="glass-card flex flex-col rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-white">
                Today&apos;s Schedule
              </h3>
              <p className="text-xs text-slate-400">
                {todayPlan ? todayPlan.energyPeak : "AI time-blocked plan"}
              </p>
            </div>
            <Link
              href="/daily-planner"
              className="btn-glass inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold text-sky-200"
            >
              <CalendarClock className="h-3.5 w-3.5" />
              {todayPlan ? "Open Planner" : "Generate"}
            </Link>
          </div>

          {todayPlan && todayPlan.blocks.length > 0 ? (
            <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
              {todayPlan.blocks.slice(0, 5).map((blk) => {
                const isBreak = blk.type === "break";
                const isReview = blk.type === "review";
                return (
                  <div
                    key={blk.id}
                    className={cn(
                      "flex items-start gap-3 rounded-2xl border px-3.5 py-2.5 transition",
                      blk.taskCompleted
                        ? "border-emerald-500/20 bg-emerald-500/[0.04] opacity-70"
                        : isBreak
                        ? "border-emerald-500/15 bg-emerald-500/[0.04]"
                        : isReview
                        ? "border-indigo-400/20 bg-indigo-500/[0.06]"
                        : "border-white/[0.08] bg-white/[0.03] hover:border-blue-400/30"
                    )}
                  >
                    <span className="mt-0.5 shrink-0 rounded-lg border border-white/10 bg-black/30 px-2 py-1 font-mono text-[11px] font-semibold text-sky-300">
                      {blk.startTime}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "truncate text-xs font-semibold",
                          blk.taskCompleted
                            ? "text-slate-400 line-through"
                            : "text-white"
                        )}
                      >
                        {blk.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">
                        {blk.startTime} – {blk.endTime} · {blk.durationMinutes}m ·{" "}
                        {blk.category}
                      </p>
                    </div>
                    {blk.taskId && (
                      <button
                        type="button"
                        disabled={togglingId === blk.taskId}
                        onClick={() =>
                          toggleTaskStatus(
                            blk.taskId!,
                            blk.taskCompleted ? "completed" : "pending",
                            blk.title
                          )
                        }
                        className="mt-1 shrink-0 text-slate-400 transition hover:text-emerald-300"
                        title="Toggle completion"
                      >
                        {blk.taskCompleted ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <Circle className="h-4 w-4" />
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
              {todayPlan.blocks.length > 5 && (
                <Link
                  href="/daily-planner"
                  className="block pt-1 text-center text-xs font-medium text-sky-300 hover:text-sky-200"
                >
                  + {todayPlan.blocks.length - 5} more blocks in Daily Planner
                </Link>
              )}
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-6 text-center">
              <CalendarClock className="h-8 w-8 text-violet-400" />
              <p className="mt-3 text-sm font-semibold text-white">
                No AI schedule generated today
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Let TaskPilot analyze your pending tasks and build a prioritized
                time-blocked plan.
              </p>
              <Link
                href="/daily-planner"
                className="btn-electric mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Build Today&apos;s Plan
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Bottom Split: Priority Focus Tasks + AI Quick Actions */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Urgent & Pending Focus Queue */}
        <div className="glass-card rounded-3xl p-5 sm:p-6 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-white">
                Priority Focus Queue
              </h3>
              <p className="text-xs text-slate-400">
                Ranked automatically by overdue status, deadline, and priority
              </p>
            </div>
            <Link
              href="/tasks"
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-300 transition hover:text-sky-200"
            >
              Manage all tasks
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {focusTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-emerald-400/25 bg-emerald-500/[0.04] p-8 text-center">
              <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-400" />
              <p className="mt-3 text-sm font-bold text-white">
                All tasks completed!
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Add a new task or decompose a big goal with AI to fill your queue.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingTask(null);
                  setModalOpen(true);
                }}
                className="btn-electric mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Your First Task
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {focusTasks.map((task) => {
                const busy = togglingId === task.id;
                return (
                  <div
                    key={task.id}
                    className="group flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3.5 transition hover:border-blue-400/35 hover:bg-white/[0.05] sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          toggleTaskStatus(task.id, task.status, task.title)
                        }
                        className="mt-0.5 shrink-0 text-slate-400 transition hover:scale-110 hover:text-emerald-400"
                        aria-label={`Mark "${task.title}" completed`}
                      >
                        {busy ? (
                          <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-sm font-semibold text-white">
                            {task.title}
                          </p>
                          <SourceAiPill source={task.source || "manual"} />
                        </div>
                        {task.description && (
                          <p className="mt-0.5 line-clamp-1 text-xs text-slate-400">
                            {task.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pl-8 sm:shrink-0 sm:pl-0">
                      <DurationPill minutes={task.estimatedMinutes} />
                      <CategoryBadge category={task.category} />
                      <PriorityBadge priority={task.priority} />
                      <DueBadge dueDate={task.dueDate} status={task.status} />
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTask(task);
                          setModalOpen(true);
                        }}
                        className="rounded-lg p-1.5 text-slate-500 opacity-100 transition hover:bg-white/10 hover:text-white sm:opacity-0 sm:group-hover:opacity-100"
                        aria-label="Edit task"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* AI Shortcuts & Recent Goals */}
        <div className="space-y-4 lg:col-span-4">
          <div className="glass-card rounded-3xl p-5">
            <h3 className="font-display text-sm font-bold text-white">
              AI Agent Toolkit
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Jump directly into automated planning workflows
            </p>

            <div className="mt-4 space-y-2.5">
              <Link
                href="/goal-generator"
                className="flex items-center justify-between gap-3 rounded-2xl border border-violet-400/25 bg-gradient-to-r from-violet-600/15 to-blue-600/10 p-3.5 transition hover:border-violet-400/50"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/20 text-violet-200">
                    <Target className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">
                      Goal-to-Task Generator
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Break exams &amp; projects into steps
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>

              <Link
                href="/assistant"
                className="flex items-center justify-between gap-3 rounded-2xl border border-sky-400/25 bg-gradient-to-r from-sky-600/15 to-indigo-600/10 p-3.5 transition hover:border-sky-400/50"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 text-sky-200">
                    <MessageSquareText className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">
                      TaskPilot AI Assistant
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Ask &ldquo;What should I do today?&rdquo;
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>
            </div>
          </div>

          <div className="glass-card rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-white">
                Saved AI Goal Plans
              </h3>
              <Link
                href="/goal-generator"
                className="text-[11px] font-semibold text-sky-300 hover:text-sky-200"
              >
                View all
              </Link>
            </div>
            {recentGoals.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">
                No AI goal roadmaps yet. Enter a goal to auto-generate prioritized
                tasks.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {recentGoals.map((g) => (
                  <Link
                    key={g.id}
                    href="/goal-generator"
                    className="block rounded-xl border border-white/[0.07] bg-white/[0.025] p-3 transition hover:border-violet-400/30 hover:bg-white/[0.05]"
                  >
                    <p className="line-clamp-2 text-xs font-medium text-slate-100">
                      {g.goalPrompt}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
                      <span>{g.timeframeDays}-day roadmap</span>
                      <span className="text-emerald-300">
                        {g.addedCount} added
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <TaskModal
        open={modalOpen}
        task={editingTask}
        onClose={() => setModalOpen(false)}
        onSaved={() => loadDashboard(true)}
      />
    </div>
  );
}
