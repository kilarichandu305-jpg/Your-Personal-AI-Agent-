import { and, eq, inArray } from "drizzle-orm";
import { differenceInHours, format, isToday } from "date-fns";
import { db } from "@/db";
import { notifications, tasks } from "@/db/schema";
import { isTaskOverdue } from "./utils";

/**
 * Synchronizes dynamic deadline notifications (overdue, upcoming within 48h, daily summary)
 * for a user without duplicating alerts already generated today.
 */
export async function syncUserNotifications(userId: string): Promise<void> {
  const todayKey = format(new Date(), "yyyy-MM-dd");

  const pendingTasks = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.status, "pending")));

  const candidates: Array<{
    taskId: string | null;
    type: "overdue" | "upcoming" | "daily_reminder";
    title: string;
    message: string;
    dedupeKey: string;
  }> = [];

  const now = new Date();
  let overdueCount = 0;
  let dueTodayCount = 0;

  for (const task of pendingTasks) {
    if (!task.dueDate) continue;
    const due = new Date(task.dueDate);

    if (isTaskOverdue(due, task.status)) {
      overdueCount += 1;
      candidates.push({
        taskId: task.id,
        type: "overdue",
        title: `Overdue: ${task.title}`,
        message: `This ${task.priority}-priority ${task.category} task was due ${format(
          due,
          "MMM d"
        )}. Reschedule or tackle it next in your Daily Planner.`,
        dedupeKey: `overdue:${task.id}:${todayKey}`,
      });
    } else if (isToday(due)) {
      dueTodayCount += 1;
      candidates.push({
        taskId: task.id,
        type: "upcoming",
        title: `Due Today: ${task.title}`,
        message: `Scheduled for today (${task.priority.toUpperCase()} priority · ~${
          task.estimatedMinutes
        }m). Keep your momentum going!`,
        dedupeKey: `upcoming:${task.id}:${todayKey}`,
      });
    } else {
      const hoursAway = differenceInHours(due, now);
      if (hoursAway > 0 && hoursAway <= 48) {
        candidates.push({
          taskId: task.id,
          type: "upcoming",
          title: `Upcoming Deadline: ${task.title}`,
          message: `Due ${format(due, "EEE, MMM d")} (~${hoursAway}h left). Priority: ${
            task.priority.charAt(0).toUpperCase() + task.priority.slice(1)
          }.`,
          dedupeKey: `upcoming:${task.id}:${todayKey}`,
        });
      }
    }
  }

  if (pendingTasks.length > 0) {
    const parts: string[] = [];
    if (dueTodayCount > 0) parts.push(`${dueTodayCount} due today`);
    if (overdueCount > 0) parts.push(`${overdueCount} overdue`);
    parts.push(`${pendingTasks.length} pending overall`);
    candidates.push({
      taskId: null,
      type: "daily_reminder",
      title: `Daily Briefing · ${format(now, "EEEE, MMM d")}`,
      message: `You have ${parts.join(", ")}. Open AI Daily Planner to generate an optimal time-blocked schedule.`,
      dedupeKey: `daily:${todayKey}`,
    });
  }

  if (candidates.length === 0) return;

  const keys = candidates.map((c) => c.dedupeKey);
  const existing = await db
    .select({ dedupeKey: notifications.dedupeKey })
    .from(notifications)
    .where(
      and(eq(notifications.userId, userId), inArray(notifications.dedupeKey, keys))
    );

  const existingSet = new Set(existing.map((e) => e.dedupeKey).filter(Boolean));
  const toInsert = candidates.filter((c) => !existingSet.has(c.dedupeKey));

  if (toInsert.length > 0) {
    await db.insert(notifications).values(
      toInsert.map((item) => ({
        userId,
        taskId: item.taskId,
        type: item.type,
        title: item.title,
        message: item.message,
        dedupeKey: item.dedupeKey,
        isRead: false,
      }))
    );
  }
}

export async function createNotification(params: {
  userId: string;
  taskId?: string | null;
  type: "overdue" | "upcoming" | "completed" | "daily_reminder" | "ai_plan";
  title: string;
  message: string;
}): Promise<void> {
  await db.insert(notifications).values({
    userId: params.userId,
    taskId: params.taskId ?? null,
    type: params.type,
    title: params.title,
    message: params.message,
    isRead: false,
  });
}
