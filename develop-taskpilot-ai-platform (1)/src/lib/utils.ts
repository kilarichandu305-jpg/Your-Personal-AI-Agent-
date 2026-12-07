import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import {
  format,
  isToday,
  isTomorrow,
  isYesterday,
  isPast,
  differenceInCalendarDays,
  startOfDay,
} from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const TASK_CATEGORIES = [
  "Study",
  "Project",
  "Work",
  "Personal",
  "Health",
  "Research",
  "General",
] as const;

export const TASK_PRIORITIES = ["high", "medium", "low"] as const;

export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export function isTaskOverdue(
  dueDate: Date | string | null | undefined,
  status: string
): boolean {
  if (!dueDate || status === "completed") return false;
  const d = typeof dueDate === "string" ? new Date(dueDate) : dueDate;
  if (Number.isNaN(d.getTime())) return false;
  return isPast(d) && !isToday(d) ? true : d.getTime() < Date.now() - 60_000 && !isEndOfTodayDefault(d);
}

function isEndOfTodayDefault(d: Date): boolean {
  return isToday(d) && d.getHours() === 23 && d.getMinutes() >= 59;
}

export function isTaskDueToday(dueDate: Date | string | null | undefined): boolean {
  if (!dueDate) return false;
  const d = typeof dueDate === "string" ? new Date(dueDate) : dueDate;
  if (Number.isNaN(d.getTime())) return false;
  return isToday(d);
}

export function formatDueLabel(
  dueDate: Date | string | null | undefined,
  status = "pending"
): { label: string; tone: "overdue" | "today" | "soon" | "normal" | "done" } {
  if (!dueDate) return { label: "No deadline", tone: "normal" };
  const d = typeof dueDate === "string" ? new Date(dueDate) : dueDate;
  if (Number.isNaN(d.getTime())) return { label: "No deadline", tone: "normal" };

  if (status === "completed") {
    return { label: format(d, "MMM d"), tone: "done" };
  }

  const diff = differenceInCalendarDays(startOfDay(d), startOfDay(new Date()));
  const hasSpecificTime = !(d.getHours() === 23 && d.getMinutes() === 59) && !(d.getHours() === 0 && d.getMinutes() === 0);
  const timeSuffix = hasSpecificTime ? ` · ${format(d, "h:mm a")}` : "";

  if (diff < 0) {
    const overdueDays = Math.abs(diff);
    return {
      label: isYesterday(d)
        ? "Yesterday"
        : `${overdueDays}d overdue`,
      tone: "overdue",
    };
  }
  if (diff === 0) {
    if (hasSpecificTime && d.getTime() < Date.now()) {
      return { label: `Today${timeSuffix} (late)`, tone: "overdue" };
    }
    return { label: `Today${timeSuffix}`, tone: "today" };
  }
  if (isTomorrow(d)) {
    return { label: `Tomorrow${timeSuffix}`, tone: "soon" };
  }
  if (diff <= 3) {
    return { label: `In ${diff}d (${format(d, "EEE")})`, tone: "soon" };
  }
  return { label: format(d, "MMM d, yyyy"), tone: "normal" };
}

export function formatMinutes(mins: number): string {
  if (!mins || mins <= 0) return "30m";
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "TP";
}

export function toDateInputValue(dueDate: Date | string | null | undefined): string {
  if (!dueDate) return "";
  const d = typeof dueDate === "string" ? new Date(dueDate) : dueDate;
  if (Number.isNaN(d.getTime())) return "";
  return format(d, "yyyy-MM-dd'T'HH:mm");
}

export function parseDueDateInput(value: string | null | undefined): Date | null {
  if (!value || !value.trim()) return null;
  const trimmed = value.trim();
  // If YYYY-MM-DD only, set end of day 23:59 so it is due that day without falsely becoming overdue at noon
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split("-").map(Number);
    return new Date(y, m - 1, d, 23, 59, 0);
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
