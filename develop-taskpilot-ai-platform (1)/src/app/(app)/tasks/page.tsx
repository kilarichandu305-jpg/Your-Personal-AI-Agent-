"use client";

import React, { useCallback, useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  Search,
  CheckCircle2,
  Circle,
  Pencil,
  Trash2,
  Loader2,
  LayoutList,
  LayoutGrid,
  SlidersHorizontal,
  X,
  CheckSquare,
} from "lucide-react";
import type { DashboardStats } from "@/lib/analytics";
import { cn, TASK_CATEGORIES } from "@/lib/utils";
import {
  CategoryBadge,
  DueBadge,
  DurationPill,
  PriorityBadge,
  SourceAiPill,
} from "@/components/task-badges";
import { TaskModal, type EditableTask } from "@/components/task-modal";
import { useToast } from "@/components/toast-provider";

const STATUS_TABS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "today", label: "Due Today" },
  { id: "overdue", label: "Overdue" },
  { id: "completed", label: "Completed" },
] as const;

function TasksWorkspaceInner() {
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const initialStatus = searchParams.get("status") || "all";

  const [tasks, setTasks] = useState<EditableTask[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [categories, setCategories] = useState<string[]>([...TASK_CATEGORIES]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState(initialStatus);
  const [priority, setPriority] = useState("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("due_asc");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<EditableTask | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 220);
    return () => clearTimeout(t);
  }, [search]);

  const loadTasks = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
        if (status !== "all") params.set("status", status);
        if (priority !== "all") params.set("priority", priority);
        if (category !== "all") params.set("category", category);
        params.set("sort", sort);

        const res = await fetch(`/api/tasks?${params.toString()}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Failed to load tasks.");
          return;
        }
        setTasks(data.tasks || []);
        setStats(data.stats || null);
        const mergedCats = Array.from(
          new Set([...TASK_CATEGORIES, ...(data.categories || [])])
        );
        setCategories(mergedCats);
      } catch {
        setError("Network error while loading tasks.");
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, status, priority, category, sort]
  );

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
    if (status !== "all") params.set("status", status);
    if (priority !== "all") params.set("priority", priority);
    if (category !== "all") params.set("category", category);
    params.set("sort", sort);

    fetch(`/api/tasks?${params.toString()}`, { cache: "no-store" })
      .then(async (res) => ({ ok: res.ok, data: await res.json() }))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok) {
          setError(data.error || "Failed to load tasks.");
          return;
        }
        setError(null);
        setTasks(data.tasks || []);
        setStats(data.stats || null);
        setCategories(
          Array.from(new Set([...TASK_CATEGORIES, ...(data.categories || [])]))
        );
      })
      .catch(() => {
        if (active) setError("Network error while loading tasks.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedSearch, status, priority, category, sort]);

  useEffect(() => {
    const onGlobalChange = () => loadTasks(true);
    window.addEventListener("taskpilot:tasks-changed", onGlobalChange);
    return () =>
      window.removeEventListener("taskpilot:tasks-changed", onGlobalChange);
  }, [loadTasks]);

  async function handleToggleComplete(task: EditableTask) {
    setBusyId(task.id);
    const nextStatus = task.status === "completed" ? "pending" : "completed";
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        toast({ title: "Could not update status", variant: "error" });
        return;
      }
      toast({
        title: nextStatus === "completed" ? "Task completed!" : "Marked pending",
        description: task.title,
        variant: nextStatus === "completed" ? "success" : "info",
      });
      await loadTasks(true);
      window.dispatchEvent(new CustomEvent("taskpilot:notifications-changed"));
    } catch {
      toast({ title: "Network error", variant: "error" });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(task: EditableTask) {
    setBusyId(task.id);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
      if (!res.ok) {
        toast({ title: "Failed to delete task", variant: "error" });
        return;
      }
      setConfirmDeleteId(null);
      toast({
        title: "Task deleted",
        description: `"${task.title}" was removed.`,
        variant: "info",
      });
      await loadTasks(true);
      window.dispatchEvent(new CustomEvent("taskpilot:notifications-changed"));
    } catch {
      toast({ title: "Network error", variant: "error" });
    } finally {
      setBusyId(null);
    }
  }

  const hasActiveFilters =
    search.trim().length > 0 ||
    status !== "all" ||
    priority !== "all" ||
    category !== "all";

  function clearFilters() {
    setSearch("");
    setStatus("all");
    setPriority("all");
    setCategory("all");
    setSort("due_asc");
  }

  function getTabCount(tabId: string): number | null {
    if (!stats) return null;
    if (tabId === "all") return stats.totalTasks;
    if (tabId === "pending") return stats.pendingTasks;
    if (tabId === "completed") return stats.completedTasks;
    if (tabId === "overdue") return stats.overdueTasks;
    if (tabId === "today") return stats.dueTodayTasks;
    return null;
  }

  return (
    <div className="animate-fade-up space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-white">
            All Tasks
          </h2>
          <p className="mt-0.5 text-sm text-slate-400">
            {stats
              ? `${stats.completedTasks} of ${stats.totalTasks} completed (${stats.productivityPercentage}% productivity)`
              : "Organize deadlines, priorities, and categories"}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center rounded-xl border border-white/10 bg-white/[0.03] p-1">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={cn(
                "rounded-lg p-1.5 transition",
                viewMode === "list"
                  ? "bg-white/15 text-white"
                  : "text-slate-400 hover:text-white"
              )}
              title="List view"
              aria-label="List view"
            >
              <LayoutList className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={cn(
                "rounded-lg p-1.5 transition",
                viewMode === "grid"
                  ? "bg-white/15 text-white"
                  : "text-slate-400 hover:text-white"
              )}
              title="Card grid view"
              aria-label="Card grid view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingTask(null);
              setModalOpen(true);
            }}
            className="btn-electric inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" />
            Add New Task
          </button>
        </div>
      </div>

      {/* Status Tabs + Filter Controls Glass Card */}
      <div className="glass-card space-y-4 rounded-3xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => {
            const count = getTabCount(tab.id);
            const active = status === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatus(tab.id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition",
                  active
                    ? "border-blue-400/40 bg-gradient-to-r from-blue-600/30 to-violet-600/30 text-white"
                    : "border-white/[0.07] bg-white/[0.02] text-slate-400 hover:bg-white/[0.06] hover:text-slate-200"
                )}
              >
                <span>{tab.label}</span>
                {count !== null && (
                  <span
                    className={cn(
                      "rounded-md px-1.5 py-0.5 font-mono text-[10px]",
                      active
                        ? "bg-white/15 text-white"
                        : tab.id === "overdue" && count > 0
                        ? "bg-rose-500/20 text-rose-300"
                        : "bg-white/[0.06] text-slate-400"
                    )}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Search Input */}
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search titles, descriptions, categories..."
              className="glass-input w-full rounded-xl py-2.5 pr-9 pl-10 text-xs sm:text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-white"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="md:col-span-2">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              aria-label="Filter by priority"
              className="glass-input w-full rounded-xl px-3 py-2.5 text-xs sm:text-sm"
            >
              <option value="all">All Priorities</option>
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by category"
              className="glass-input w-full rounded-xl px-3 py-2.5 text-xs sm:text-sm"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 md:col-span-3">
            <div className="relative flex-1">
              <SlidersHorizontal className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="Sort tasks"
                className="glass-input w-full rounded-xl py-2.5 pr-3 pl-8 text-xs sm:text-sm"
              >
                <option value="due_asc">Soonest Deadline</option>
                <option value="priority">Highest Priority</option>
                <option value="newest">Newest Created</option>
                <option value="title">Alphabetical (A–Z)</option>
              </select>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="btn-glass shrink-0 rounded-xl px-3 py-2.5 text-xs font-medium text-sky-300"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Task Results */}
      {error && (
        <div className="rounded-2xl border border-rose-500/35 bg-rose-500/12 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-20 animate-pulse rounded-2xl border border-white/[0.07] bg-white/[0.03]"
            />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="glass-card rounded-3xl p-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-sky-300">
            <CheckSquare className="h-6 w-6" />
          </div>
          <h3 className="mt-4 font-display text-lg font-bold text-white">
            {hasActiveFilters ? "No tasks match your filters" : "No tasks yet"}
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-400">
            {hasActiveFilters
              ? "Try resetting your search query, priority, or category filter."
              : "Create your first task manually or use the AI Goal-to-Task Generator to auto-populate your schedule."}
          </p>
          <div className="mt-5 flex justify-center gap-2.5">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="btn-glass rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setModalOpen(true);
              }}
              className="btn-electric inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Task
            </button>
          </div>
        </div>
      ) : viewMode === "list" ? (
        <div className="space-y-2.5">
          {tasks.map((task) => {
            const done = task.status === "completed";
            const busy = busyId === task.id;
            const confirming = confirmDeleteId === task.id;
            return (
              <div
                key={task.id}
                className={cn(
                  "glass-card group flex flex-col justify-between gap-3 rounded-2xl p-4 transition sm:flex-row sm:items-center",
                  done
                    ? "border-emerald-500/15 bg-emerald-500/[0.025] opacity-80"
                    : "hover:border-blue-400/35"
                )}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleComplete(task)}
                    className="mt-0.5 shrink-0 transition hover:scale-110"
                    aria-label={
                      done
                        ? `Reopen "${task.title}"`
                        : `Complete "${task.title}"`
                    }
                  >
                    {busy ? (
                      <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
                    ) : done ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <Circle className="h-5 w-5 text-slate-400 hover:text-emerald-300" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={cn(
                          "text-sm font-semibold",
                          done
                            ? "text-slate-400 line-through"
                            : "text-white"
                        )}
                      >
                        {task.title}
                      </h3>
                      <SourceAiPill source={task.source || "manual"} />
                    </div>
                    {task.description && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">
                        {task.description}
                      </p>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <PriorityBadge priority={task.priority} />
                      <CategoryBadge category={task.category} />
                      <DueBadge dueDate={task.dueDate} status={task.status} />
                      <DurationPill minutes={task.estimatedMinutes} />
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-1.5 pl-8 sm:pl-0">
                  {confirming ? (
                    <div className="flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/12 px-2.5 py-1.5">
                      <span className="text-[11px] font-medium text-rose-200">
                        Delete?
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(task)}
                        className="rounded-lg bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white hover:bg-rose-400"
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg bg-white/10 px-2 py-0.5 text-[11px] font-medium text-slate-200 hover:bg-white/20"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTask(task);
                          setModalOpen(true);
                        }}
                        className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2 text-slate-400 transition hover:border-blue-400/35 hover:bg-white/10 hover:text-white"
                        title="Edit task"
                        aria-label={`Edit "${task.title}"`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(task.id)}
                        className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2 text-slate-400 transition hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-rose-300"
                        title="Delete task"
                        aria-label={`Delete "${task.title}"`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {tasks.map((task) => {
            const done = task.status === "completed";
            const busy = busyId === task.id;
            const confirming = confirmDeleteId === task.id;
            return (
              <div
                key={task.id}
                className={cn(
                  "glass-card glass-card-hover flex flex-col justify-between rounded-2xl p-5",
                  done && "border-emerald-500/20 opacity-80"
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleComplete(task)}
                      className="mt-0.5 shrink-0"
                      aria-label="Toggle task status"
                    >
                      {busy ? (
                        <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
                      ) : done ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                      ) : (
                        <Circle className="h-5 w-5 text-slate-400 hover:text-emerald-300" />
                      )}
                    </button>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <SourceAiPill source={task.source || "manual"} />
                      <PriorityBadge priority={task.priority} />
                    </div>
                  </div>

                  <h3
                    className={cn(
                      "mt-3 font-display text-sm font-bold leading-snug",
                      done ? "text-slate-400 line-through" : "text-white"
                    )}
                  >
                    {task.title}
                  </h3>
                  {task.description && (
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-400">
                      {task.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 space-y-3 border-t border-white/[0.07] pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <CategoryBadge category={task.category} />
                    <DueBadge dueDate={task.dueDate} status={task.status} />
                  </div>
                  <div className="flex items-center justify-between">
                    <DurationPill minutes={task.estimatedMinutes} />
                    {confirming ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDelete(task)}
                          className="rounded-lg bg-rose-500 px-2 py-1 text-[10px] font-bold text-white"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg bg-white/10 px-2 py-1 text-[10px] text-slate-200"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTask(task);
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                          aria-label="Edit task"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(task.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                          aria-label="Delete task"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TaskModal
        open={modalOpen}
        task={editingTask}
        onClose={() => setModalOpen(false)}
        onSaved={() => loadTasks(true)}
      />
    </div>
  );
}

export default function TasksPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-3xl border border-white/10 bg-white/[0.04]" />
      }
    >
      <TasksWorkspaceInner />
    </Suspense>
  );
}
