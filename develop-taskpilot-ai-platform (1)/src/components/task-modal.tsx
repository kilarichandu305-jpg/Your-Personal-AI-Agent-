"use client";

import React, { useEffect, useState } from "react";
import { X, Loader2, Calendar, Clock, Tag, Flag, Plus, Save } from "lucide-react";
import { format } from "date-fns";
import {
  cn,
  TASK_CATEGORIES,
  toDateInputValue,
  type TaskPriority,
} from "@/lib/utils";
import { useToast } from "./toast-provider";

export interface EditableTask {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: "high" | "medium" | "low";
  status: "pending" | "completed";
  dueDate: string | Date | null;
  estimatedMinutes: number;
  source?: string;
}

interface TaskModalProps {
  open: boolean;
  onClose: () => void;
  task?: EditableTask | null;
  onSaved?: (task: EditableTask) => void;
}

function getDefaultDueDate(): string {
  const d = new Date();
  d.setHours(23, 59, 0, 0);
  return format(d, "yyyy-MM-dd'T'HH:mm");
}

export function TaskModal({ open, onClose, task, onSaved }: TaskModalProps) {
  if (!open) return null;
  return (
    <TaskModalInner
      key={task?.id || "new-task"}
      task={task}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function TaskModalInner({
  onClose,
  task,
  onSaved,
}: Omit<TaskModalProps, "open">) {
  const { toast } = useToast();
  const isEditing = Boolean(task?.id);

  const [title, setTitle] = useState(() => task?.title || "");
  const [description, setDescription] = useState(() => task?.description || "");
  const [category, setCategory] = useState<string>(() => task?.category || "Study");
  const [priority, setPriority] = useState<TaskPriority>(() => task?.priority || "medium");
  const [dueDate, setDueDate] = useState(() =>
    task ? toDateInputValue(task.dueDate) : getDefaultDueDate()
  );
  const [estimatedMinutes, setEstimatedMinutes] = useState(
    () => task?.estimatedMinutes || 45
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Please enter a task title.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const endpoint = isEditing ? `/api/tasks/${task!.id}` : "/api/tasks";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmed,
          description: description.trim(),
          category,
          priority,
          dueDate: dueDate ? new Date(dueDate).toISOString() : null,
          estimatedMinutes: Number(estimatedMinutes) || 45,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save task.");
        return;
      }

      toast({
        title: isEditing ? "Task updated" : "Task created",
        description: `"${data.task.title}" saved to your workspace.`,
        variant: "success",
      });

      onSaved?.(data.task);
      window.dispatchEvent(new CustomEvent("taskpilot:tasks-changed"));
      onClose();
    } catch {
      setError("Network error while saving task. Please retry.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-panel animate-fade-up relative w-full max-w-lg rounded-3xl border border-white/15 p-6 shadow-2xl shadow-indigo-950/60">
        {/* Luminous top hairline */}
        <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/60 to-transparent" />

        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2
              id="task-modal-title"
              className="font-display text-lg font-bold tracking-tight text-white"
            >
              {isEditing ? "Edit Task" : "Quick Add Task"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {isEditing
                ? "Update details, priority, or deadline."
                : "Saved persistently and automatically factored into AI Daily Planner."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-3.5 py-2.5 text-xs font-medium text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Task Title <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Revise Operating Systems scheduling algorithms"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              maxLength={160}
              autoFocus
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Description / Notes
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add concrete sub-steps, links, chapters, or deliverables..."
              rows={3}
              maxLength={1500}
              className="glass-input w-full resize-none rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Flag className="h-3.5 w-3.5 text-violet-400" />
              Priority Level
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["high", "medium", "low"] as const).map((level) => {
                const active = priority === level;
                const activeStyle =
                  level === "high"
                    ? "border-rose-400/60 bg-rose-500/20 text-rose-200 shadow-inner"
                    : level === "medium"
                    ? "border-amber-400/60 bg-amber-500/20 text-amber-200 shadow-inner"
                    : "border-sky-400/60 bg-sky-500/20 text-sky-200 shadow-inner";
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setPriority(level)}
                    className={cn(
                      "rounded-xl border px-3 py-2 text-xs font-semibold capitalize transition",
                      active
                        ? activeStyle
                        : "border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-slate-200"
                    )}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Tag className="h-3.5 w-3.5 text-sky-400" />
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2.5 text-sm"
              >
                {TASK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Clock className="h-3.5 w-3.5 text-indigo-400" />
                Est. Duration (minutes)
              </label>
              <input
                type="number"
                min={5}
                max={600}
                step={5}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Calendar className="h-3.5 w-3.5 text-blue-400" />
                Deadline / Due Date
              </label>
              {dueDate && (
                <button
                  type="button"
                  onClick={() => setDueDate("")}
                  className="text-[11px] text-slate-400 transition hover:text-sky-300"
                >
                  Clear date
                </button>
              )}
            </div>
            <input
              type="datetime-local"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-glass rounded-xl px-4 py-2.5 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-electric inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isEditing ? (
                <Save className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {saving
                ? "Saving..."
                : isEditing
                ? "Save Changes"
                : "Add Task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
