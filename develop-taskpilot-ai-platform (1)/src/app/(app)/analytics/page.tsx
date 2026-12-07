"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  TrendingUp,
  CheckCircle2,
  Clock,
  Flame,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import type { DashboardStats } from "@/lib/analytics";
import { cn } from "@/lib/utils";

interface AnalyticsPayload {
  range: "7d" | "14d" | "30d";
  stats: DashboardStats;
  summary: {
    completedInRange: number;
    avgPerDay: number;
    totalFocusHoursCompleted: number;
    onTimeRate: number;
  };
  dailyCompletion: Array<{
    label: string;
    fullDate: string;
    completed: number;
    pending: number;
    due: number;
    score: number;
    focusHours: number;
  }>;
  weeklyProductivity: Array<{
    week: string;
    rangeLabel: string;
    completed: number;
    scheduled: number;
    pending: number;
    productivity: number;
  }>;
  monthlyProductivity: Array<{
    month: string;
    fullMonth: string;
    completed: number;
    total: number;
    pending: number;
    focusHours: number;
    productivity: number;
  }>;
  statusBreakdown: Array<{ name: string; value: number; color: string }>;
  categoryBreakdown: Array<{
    category: string;
    completed: number;
    pending: number;
    total: number;
    rate: number;
  }>;
  priorityBreakdown: Array<{
    priority: string;
    color: string;
    total: number;
    completed: number;
    pending: number;
    rate: number;
  }>;
  insights: string[];
}

const TOOLTIP_STYLE = {
  backgroundColor: "#070d20",
  border: "1px solid rgba(255,255,255,0.14)",
  borderRadius: "14px",
  fontSize: "12px",
  color: "#f8fafc",
  boxShadow: "0 16px 36px rgba(0,0,0,0.6)",
};

export default function AnalyticsPage() {
  const [range, setRange] = useState<"7d" | "14d" | "30d">("14d");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (r: "7d" | "14d" | "30d", showLoader = true) => {
    if (showLoader) setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/analytics?range=${r}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load analytics.");
        return;
      }
      setData(json);
    } catch {
      setError("Network error while loading analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`/api/analytics?range=${range}`, { cache: "no-store" })
      .then(async (res) => ({ ok: res.ok, json: await res.json() }))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) setError(json.error || "Failed to load analytics.");
        else {
          setError(null);
          setData(json);
        }
      })
      .catch(() => {
        if (active) setError("Network error while loading analytics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range]);

  useEffect(() => {
    const onChange = () => loadAnalytics(range);
    window.addEventListener("taskpilot:tasks-changed", onChange);
    return () => window.removeEventListener("taskpilot:tasks-changed", onChange);
  }, [range, loadAnalytics]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-80 animate-pulse rounded-3xl border border-white/10 bg-white/[0.04]"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-rose-400" />
        <p className="mt-3 text-sm font-semibold text-white">{error}</p>
        <button
          type="button"
          onClick={() => loadAnalytics(range)}
          className="btn-electric mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      </div>
    );
  }

  const {
    stats,
    summary,
    dailyCompletion,
    weeklyProductivity,
    monthlyProductivity,
    statusBreakdown,
    categoryBreakdown,
    priorityBreakdown,
    insights,
  } = data;

  const hasPieData = statusBreakdown.some((s) => s.value > 0);

  return (
    <div className="animate-fade-up space-y-6">
      {/* Header + Range Switcher */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-white">
            Productivity Analytics
          </h2>
          <p className="mt-0.5 text-sm text-slate-400">
            Live metrics computed directly from your persisted task completions
          </p>
        </div>

        <div className="flex items-center gap-1 self-start rounded-2xl border border-white/10 bg-white/[0.03] p-1">
          {(
            [
              { id: "7d", label: "7 Days" },
              { id: "14d", label: "14 Days" },
              { id: "30d", label: "30 Days" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={cn(
                "rounded-xl px-3.5 py-1.5 text-xs font-semibold transition",
                range === opt.id
                  ? "bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow"
                  : "text-slate-400 hover:text-white"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top 5 KPI Highlights */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="glass-card rounded-2xl border-violet-400/25 bg-gradient-to-br from-blue-600/18 to-violet-600/22 p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-violet-100">
            <span>Productivity %</span>
            <TrendingUp className="h-4 w-4 text-sky-300" />
          </div>
          <p className="mt-3 font-display text-3xl font-extrabold text-white">
            {stats.productivityPercentage}%
          </p>
          <p className="mt-1 text-[11px] text-slate-300">
            {stats.completedTasks}/{stats.totalTasks} tasks closed
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>Done ({range.toUpperCase()})</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-3 font-display text-3xl font-extrabold text-emerald-300">
            {summary.completedInRange}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Avg {summary.avgPerDay} tasks/day
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>Focus Hours</span>
            <Clock className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-3 font-display text-3xl font-extrabold text-white">
            {summary.totalFocusHoursCompleted}h
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Completed deep-work est.
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>Active Streak</span>
            <Flame className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-3 font-display text-3xl font-extrabold text-amber-200">
            {stats.currentStreakDays}d
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Consecutive active days
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>On-Time Rate</span>
            <ShieldCheck className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-3 font-display text-3xl font-extrabold text-white">
            {summary.onTimeRate}%
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {stats.overdueTasks} currently overdue
          </p>
        </div>
      </div>

      {/* Row 1: Daily Task Completion + Completed vs Pending Donut */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="glass-card rounded-3xl p-5 sm:p-6 lg:col-span-8">
          <div className="mb-5">
            <h3 className="font-display text-base font-bold text-white">
              Daily Task Completion
            </h3>
            <p className="text-xs text-slate-400">
              Completed tasks vs remaining scheduled volume ({range === "7d" ? "last 7 days" : range === "30d" ? "last 30 days" : "last 14 days"})
            </p>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dailyCompletion}
                margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="dailyDoneGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38BDF8" stopOpacity={1} />
                    <stop offset="100%" stopColor="#3B82F6" stopOpacity={0.75} />
                  </linearGradient>
                  <linearGradient id="dailyPendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#A855F7" stopOpacity={0.75} />
                    <stop offset="100%" stopColor="#6D28D9" stopOpacity={0.35} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  interval={range === "30d" ? 4 : range === "14d" ? 1 : 0}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  labelFormatter={(label, payload) =>
                    payload?.[0]?.payload?.fullDate || String(label)
                  }
                />
                <Legend
                  wrapperStyle={{ fontSize: "12px", paddingTop: "10px" }}
                />
                <Bar
                  dataKey="completed"
                  name="Completed"
                  fill="url(#dailyDoneGrad)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={32}
                />
                <Bar
                  dataKey="pending"
                  name="Due & Pending"
                  fill="url(#dailyPendGrad)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Completed vs Pending Donut */}
        <div className="glass-card flex flex-col justify-between rounded-3xl p-5 sm:p-6 lg:col-span-4">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              Completed vs Pending
            </h3>
            <p className="text-xs text-slate-400">
              Current task status distribution
            </p>
          </div>

          <div className="relative h-[230px] w-full">
            {hasPieData ? (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusBreakdown.filter((s) => s.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={88}
                      paddingAngle={4}
                      stroke="rgba(4,7,17,0.8)"
                      strokeWidth={2}
                    >
                      {statusBreakdown
                        .filter((s) => s.value > 0)
                        .map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-3xl font-extrabold text-white">
                    {stats.productivityPercentage}%
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">
                    completed
                  </span>
                </div>
              </>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">
                No tasks recorded yet
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-white/[0.07] pt-3">
            {statusBreakdown.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between text-xs"
              >
                <span className="flex items-center gap-2 text-slate-300">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.name}
                </span>
                <span className="font-mono font-semibold text-white">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Weekly Productivity Trend + Monthly Productivity Overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-card rounded-3xl p-5 sm:p-6">
          <div className="mb-5">
            <h3 className="font-display text-base font-bold text-white">
              Weekly Productivity Trend
            </h3>
            <p className="text-xs text-slate-400">
              6-week completion rate (%) and velocity trajectory
            </p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={weeklyProductivity}
                margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="weeklyAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.55} />
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="week"
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit="%"
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  labelFormatter={(label, payload) =>
                    payload?.[0]?.payload?.rangeLabel || String(label)
                  }
                  formatter={(value, name) =>
                    name === "Productivity %"
                      ? [`${value}%`, name]
                      : [value, name]
                  }
                />
                <Area
                  type="monotone"
                  dataKey="productivity"
                  name="Productivity %"
                  stroke="#A78BFA"
                  strokeWidth={2.6}
                  fill="url(#weeklyAreaGrad)"
                  activeDot={{ r: 5, fill: "#38BDF8" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-3xl p-5 sm:p-6">
          <div className="mb-5">
            <h3 className="font-display text-base font-bold text-white">
              Monthly Productivity Overview
            </h3>
            <p className="text-xs text-slate-400">
              Completed vs pending tasks over the last 6 months
            </p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyProductivity}
                margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="monthGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#059669" stopOpacity={0.6} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="month"
                  tick={{ fill: "#94A3B8", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  labelFormatter={(label, payload) =>
                    payload?.[0]?.payload?.fullMonth || String(label)
                  }
                />
                <Legend
                  wrapperStyle={{ fontSize: "12px", paddingTop: "10px" }}
                />
                <Bar
                  dataKey="completed"
                  name="Completed"
                  fill="url(#monthGrad)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="pending"
                  name="Pending"
                  fill="#475569"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Category Breakdown + Priority Efficiency + Insights */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="glass-card rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <h3 className="font-display text-base font-bold text-white">
            Performance by Category
          </h3>
          <p className="mb-4 text-xs text-slate-400">
            Completion rate across your task categories
          </p>
          {categoryBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500">No category data yet.</p>
          ) : (
            <div className="space-y-3.5">
              {categoryBreakdown.map((c) => (
                <div key={c.category}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200">
                      {c.category}
                    </span>
                    <span className="font-mono text-slate-400">
                      {c.completed}/{c.total} ({c.rate}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 via-indigo-400 to-violet-400 transition-all duration-700"
                      style={{ width: `${Math.max(c.rate > 0 ? 4 : 0, c.rate)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card rounded-3xl p-5 sm:p-6 lg:col-span-3">
          <h3 className="font-display text-base font-bold text-white">
            Priority Mix
          </h3>
          <p className="mb-4 text-xs text-slate-400">
            Completed vs open by urgency
          </p>
          <div className="space-y-4">
            {priorityBreakdown.map((p) => (
              <div
                key={p.priority}
                className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-semibold text-white">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: p.color }}
                    />
                    {p.priority}
                  </span>
                  <span className="font-mono text-slate-300">{p.rate}%</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${p.rate}%`,
                      backgroundColor: p.color,
                    }}
                  />
                </div>
                <p className="mt-1.5 text-[10px] text-slate-400">
                  {p.completed} completed · {p.pending} pending
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card rounded-3xl border-violet-400/20 bg-gradient-to-br from-blue-600/12 via-indigo-900/20 to-violet-700/18 p-5 sm:p-6 lg:col-span-4">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-violet-200 uppercase">
            <Sparkles className="h-4 w-4 text-sky-300" />
            Smart Analytics Summary
          </div>
          <ul className="mt-4 space-y-3 text-xs leading-relaxed text-slate-200">
            {insights.map((line, i) => (
              <li
                key={i}
                className="flex items-start gap-2.5 rounded-2xl border border-white/[0.08] bg-black/20 p-3"
              >
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
