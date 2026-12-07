"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import {
  Sparkles,
  CheckCircle2,
  Circle,
  CalendarClock,
  Target,
  TrendingUp,
  Clock,
  AlertTriangle,
  LayoutDashboard,
} from "lucide-react";
import { cn } from "@/lib/utils";

type PreviewTab = "dashboard" | "goal" | "planner";

const INITIAL_SAMPLE_TASKS = [
  {
    id: "s1",
    title: "Polish TaskPilot AI Hackathon Pitch Deck",
    category: "Project",
    priority: "High",
    due: "Today",
    done: false,
  },
  {
    id: "s2",
    title: "Review Neural Networks Backprop Notes",
    category: "Study",
    priority: "High",
    due: "Today",
    done: false,
  },
  {
    id: "s3",
    title: "Design PostgreSQL schema & Drizzle tables",
    category: "Project",
    priority: "Medium",
    due: "Done",
    done: true,
  },
  {
    id: "s4",
    title: "Solve 4 Dynamic Programming practice sets",
    category: "Study",
    priority: "Medium",
    due: "Done",
    done: true,
  },
];

const WEEKLY_BARS = [
  { day: "Mon", pct: 68, count: 4 },
  { day: "Tue", pct: 82, count: 5 },
  { day: "Wed", pct: 58, count: 3 },
  { day: "Thu", pct: 91, count: 6 },
  { day: "Fri", pct: 76, count: 4 },
  { day: "Sat", pct: 64, count: 3 },
  { day: "Sun", pct: 88, count: 5 },
];

const SAMPLE_GOAL_STEPS = [
  {
    day: "Day 1",
    title: "Audit syllabus & rank high-weightage exam modules",
    priority: "High",
    mins: "60m",
  },
  {
    day: "Day 3",
    title: "Master OS scheduling algorithms & deadlocks",
    priority: "High",
    mins: "90m",
  },
  {
    day: "Day 7",
    title: "DBMS normalization, indexing & SQL tuning drills",
    priority: "High",
    mins: "85m",
  },
  {
    day: "Day 12",
    title: "Timed full-length mock exam #1 & error log",
    priority: "High",
    mins: "120m",
  },
  {
    day: "Day 15",
    title: "Active-recall formula sheet sprint & rest",
    priority: "Medium",
    mins: "45m",
  },
];

const SAMPLE_SCHEDULE = [
  {
    time: "09:00",
    title: "Submit Distributed Systems Lab 4",
    tag: "Deep Work",
    color: "from-rose-500/25 to-violet-500/20 border-rose-400/30",
  },
  {
    time: "10:15",
    title: "Polish AI Hackathon Pitch Deck",
    tag: "High Priority",
    color: "from-blue-500/25 to-indigo-500/20 border-blue-400/35",
  },
  {
    time: "11:45",
    title: "Reply to internship mentor email",
    tag: "Quick Win",
    color: "from-sky-500/20 to-cyan-500/15 border-sky-400/30",
  },
  {
    time: "14:00",
    title: "Neural Networks Backpropagation Drill",
    tag: "Exam Prep",
    color: "from-violet-500/25 to-purple-500/20 border-violet-400/35",
  },
];

export function LandingDashboardPreview() {
  const [activeTab, setActiveTab] = useState<PreviewTab>("dashboard");
  const [autoPlay, setAutoPlay] = useState(true);
  const [tasks, setTasks] = useState(INITIAL_SAMPLE_TASKS);

  useEffect(() => {
    if (!autoPlay) return;
    const order: PreviewTab[] = ["dashboard", "goal", "planner"];
    const timer = setInterval(() => {
      setActiveTab((prev) => order[(order.indexOf(prev) + 1) % order.length]);
    }, 6500);
    return () => clearInterval(timer);
  }, [autoPlay]);

  const completedCount = tasks.filter((t) => t.done).length + 12;
  const totalCount = tasks.length + 18;
  const pendingCount = totalCount - completedCount;
  const prodPct = Math.round((completedCount / totalCount) * 100);

  function toggleSampleTask(id: string) {
    setAutoPlay(false);
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    );
  }

  return (
    <div className="relative mx-auto mt-14 max-w-5xl">
      {/* Glowing backdrop halos */}
      <div className="animate-pulse-glow pointer-events-none absolute -inset-4 -z-10 rounded-[36px] bg-gradient-to-r from-blue-600/25 via-indigo-500/20 to-violet-600/30 blur-3xl" />

      {/* Browser / SaaS Glass Frame */}
      <div className="overflow-hidden rounded-[26px] border border-white/15 bg-[#060b1c]/90 shadow-[0_32px_90px_-20px_rgba(37,99,235,0.35)] backdrop-blur-2xl">
        {/* Top Window Chrome */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-white/[0.03] px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
            <span className="ml-2 hidden rounded-md border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 font-mono text-[11px] text-slate-400 sm:inline-block">
              app.taskpilot.ai/{activeTab}
            </span>
          </div>

          {/* Interactive Preview Switcher */}
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#040712]/80 p-1">
            {[
              { id: "dashboard" as const, label: "Dashboard", icon: LayoutDashboard },
              { id: "goal" as const, label: "Goal AI", icon: Target },
              { id: "planner" as const, label: "Daily Planner", icon: CalendarClock },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setActiveTab(tab.id);
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition",
                    isActive
                      ? "bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow"
                      : "text-slate-400 hover:text-white"
                  )}
                >
                  <Icon className="h-3 w-3" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Preview Inner Body */}
        <div className="p-4 sm:p-6">
          {activeTab === "dashboard" && (
            <div className="animate-fade-up space-y-5">
              {/* Top Greeting Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="relative h-9 w-9 overflow-hidden rounded-xl border border-white/15">
                    <Image
                      src="/images/user-avatar-alex.png"
                      alt="Alex Rivera preview avatar"
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">
                      Good morning, Alex Rivera
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Click any task below to see live productivity recalculation
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-[11px] font-semibold text-sky-300">
                  <Sparkles className="h-3 w-3" />
                  Interactive Preview
                </span>
              </div>

              {/* 4 KPI Mini Cards */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5">
                  <p className="text-[11px] font-medium text-slate-400">Total Tasks</p>
                  <p className="mt-1 font-display text-2xl font-bold text-white">
                    {totalCount}
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-sky-300">
                    <TrendingUp className="h-3 w-3" /> Active sprint
                  </span>
                </div>
                <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.05] p-3.5">
                  <p className="text-[11px] font-medium text-emerald-200/80">
                    Completed
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-emerald-300">
                    {completedCount}
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-emerald-300/80">
                    <CheckCircle2 className="h-3 w-3" /> 7-day streak
                  </span>
                </div>
                <div className="rounded-2xl border border-rose-500/20 bg-rose-500/[0.05] p-3.5">
                  <p className="text-[11px] font-medium text-rose-200/80">
                    Pending / Due
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-white">
                    {pendingCount}
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-rose-300">
                    <AlertTriangle className="h-3 w-3" /> 2 high priority
                  </span>
                </div>
                <div className="rounded-2xl border border-violet-500/25 bg-gradient-to-br from-blue-600/15 to-violet-600/20 p-3.5">
                  <p className="text-[11px] font-medium text-violet-200">
                    Productivity
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-white">
                    {prodPct}%
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-400 to-violet-400 transition-all duration-500"
                      style={{ width: `${prodPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Lower Split: Animated Chart + Interactive Task List */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 lg:col-span-5">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-semibold text-white">
                      Weekly Productivity
                    </p>
                    <span className="text-[11px] font-semibold text-emerald-300">
                      +18% vs last wk
                    </span>
                  </div>
                  <div className="flex h-36 items-end justify-between gap-2 pt-3">
                    {WEEKLY_BARS.map((bar) => (
                      <div
                        key={bar.day}
                        className="group flex flex-1 flex-col items-center gap-1.5"
                      >
                        <div className="relative flex h-28 w-full items-end overflow-hidden rounded-lg bg-white/[0.04]">
                          <div
                            className="w-full rounded-t-lg bg-gradient-to-t from-blue-600 via-indigo-500 to-sky-400 transition-all duration-500 group-hover:from-violet-600 group-hover:to-sky-300"
                            style={{ height: `${bar.pct}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-medium text-slate-400">
                          {bar.day}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 lg:col-span-7">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-semibold text-white">
                      Today&apos;s Priority Focus
                    </p>
                    <span className="text-[11px] text-slate-400">
                      Interactive demo checklist
                    </span>
                  </div>
                  <div className="space-y-2">
                    {tasks.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggleSampleTask(t.id)}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition",
                          t.done
                            ? "border-emerald-500/20 bg-emerald-500/[0.04] opacity-75"
                            : "border-white/[0.08] bg-white/[0.03] hover:border-blue-400/35 hover:bg-white/[0.06]"
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {t.done ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                          ) : (
                            <Circle className="h-4 w-4 shrink-0 text-slate-400" />
                          )}
                          <span
                            className={cn(
                              "truncate text-xs font-medium",
                              t.done
                                ? "text-slate-400 line-through"
                                : "text-slate-100"
                            )}
                          >
                            {t.title}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="hidden rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-slate-300 sm:inline">
                            {t.category}
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                              t.priority === "High"
                                ? "bg-rose-500/15 text-rose-300"
                                : "bg-amber-500/15 text-amber-300"
                            )}
                          >
                            {t.priority}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "goal" && (
            <div className="animate-fade-up space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-400/25 bg-gradient-to-r from-blue-600/12 via-indigo-600/12 to-violet-600/18 p-4">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-violet-300">
                    <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                    User Goal Prompt
                  </span>
                  <p className="text-sm font-semibold text-white">
                    &ldquo;I want to prepare for my semester examinations in 15 days.&rdquo;
                  </p>
                </div>
                <span className="rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-3 py-1.5 text-[11px] font-semibold text-white">
                  15-Day AI Roadmap Generated
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {SAMPLE_GOAL_STEPS.map((step, i) => (
                  <div
                    key={step.day}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-500/20 font-mono text-[11px] font-bold text-sky-300">
                        {i + 1}
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-white">
                          {step.title}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          Recommended target: {step.day} · Est. {step.mins}
                        </p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[10px] font-semibold",
                        step.priority === "High"
                          ? "border-rose-400/30 bg-rose-500/15 text-rose-300"
                          : "border-amber-400/30 bg-amber-500/15 text-amber-300"
                      )}
                    >
                      {step.priority} Priority
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "planner" && (
            <div className="animate-fade-up grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="space-y-2.5 md:col-span-8">
                <p className="text-xs font-semibold text-slate-300">
                  Optimized Time-Blocked Schedule · Peak Morning Focus
                </p>
                {SAMPLE_SCHEDULE.map((blk) => (
                  <div
                    key={blk.time}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-xl border bg-gradient-to-r px-4 py-3",
                      blk.color
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className="rounded-lg bg-black/30 px-2 py-1 font-mono text-[11px] font-semibold text-white">
                        {blk.time}
                      </span>
                      <span className="text-xs font-semibold text-white">
                        {blk.title}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2.5 py-0.5 text-[10px] font-medium text-slate-100">
                      <Clock className="h-2.5 w-2.5" />
                      {blk.tag}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-violet-400/20 bg-white/[0.03] p-4 md:col-span-4">
                <div className="flex items-center gap-3">
                  <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-white/15">
                    <Image
                      src="/images/ai-assistant-orb.png"
                      alt="TaskPilot AI Orb"
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">
                      TaskPilot AI Insight
                    </p>
                    <p className="text-[10px] text-sky-300">Schedule Optimizer</p>
                  </div>
                </div>
                <p className="my-4 text-xs leading-relaxed text-slate-300">
                  &ldquo;Front-loading your overdue Lab 4 report at 09:00 removes
                  deadline stress before your Hackathon pitch sprint. Short 15m
                  recovery gaps keep afternoon retention high.&rdquo;
                </p>
                <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] text-slate-300">
                  Deep Work Planned:{" "}
                  <span className="font-semibold text-white">3h 45m</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
