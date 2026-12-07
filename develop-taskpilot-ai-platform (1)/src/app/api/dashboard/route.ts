import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { format } from "date-fns";
import { db } from "@/db";
import { dailyPlans, goalPlans, notifications, tasks } from "@/db/schema";
import { requireApiUser } from "@/lib/auth";
import { buildWeeklyChartSeries, computeTaskStats } from "@/lib/analytics";
import { getAiConfigStatus } from "@/lib/ai";
import { syncUserNotifications } from "@/lib/notifications";
import { isTaskDueToday, isTaskOverdue } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    await syncUserNotifications(auth.user.id).catch(() => {});

    const todayStr = format(new Date(), "yyyy-MM-dd");

    const [allTasks, todayPlanRows, unreadRows, recentGoals] = await Promise.all([
      db
        .select()
        .from(tasks)
        .where(eq(tasks.userId, auth.user.id))
        .orderBy(desc(tasks.createdAt)),
      db
        .select()
        .from(dailyPlans)
        .where(
          and(eq(dailyPlans.userId, auth.user.id), eq(dailyPlans.planDate, todayStr))
        )
        .orderBy(desc(dailyPlans.createdAt))
        .limit(1),
      db
        .select({ id: notifications.id })
        .from(notifications)
        .where(
          and(
            eq(notifications.userId, auth.user.id),
            eq(notifications.isRead, false)
          )
        ),
      db
        .select({
          id: goalPlans.id,
          goalPrompt: goalPlans.goalPrompt,
          timeframeDays: goalPlans.timeframeDays,
          addedCount: goalPlans.addedCount,
          createdAt: goalPlans.createdAt,
        })
        .from(goalPlans)
        .where(eq(goalPlans.userId, auth.user.id))
        .orderBy(desc(goalPlans.createdAt))
        .limit(3),
    ]);

    const stats = computeTaskStats(allTasks, auth.user.dailyGoal);
    const weeklyChart = buildWeeklyChartSeries(allTasks, 7);

    const priorityRank: Record<string, number> = { high: 0, medium: 1, low: 2 };
    const focusTasks = allTasks
      .filter((t) => t.status === "pending")
      .sort((a, b) => {
        const aOver = isTaskOverdue(a.dueDate, a.status) ? 0 : isTaskDueToday(a.dueDate) ? 1 : 2;
        const bOver = isTaskOverdue(b.dueDate, b.status) ? 0 : isTaskDueToday(b.dueDate) ? 1 : 2;
        if (aOver !== bOver) return aOver - bOver;
        const pr = (priorityRank[a.priority] ?? 1) - (priorityRank[b.priority] ?? 1);
        if (pr !== 0) return pr;
        const da = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        const dbTime = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        return da - dbTime;
      })
      .slice(0, 7);

    const completedRecent = allTasks
      .filter((t) => t.status === "completed")
      .sort(
        (a, b) =>
          new Date(b.completedAt || b.updatedAt).getTime() -
          new Date(a.completedAt || a.updatedAt).getTime()
      )
      .slice(0, 4);

    // Map task completion statuses for today's schedule blocks
    const statusById = new Map(allTasks.map((t) => [t.id, t.status]));
    const todayPlan = todayPlanRows[0]
      ? {
          ...todayPlanRows[0],
          blocks: todayPlanRows[0].blocks.map((b) => ({
            ...b,
            taskCompleted: b.taskId ? statusById.get(b.taskId) === "completed" : false,
          })),
        }
      : null;

    // Fallback lightweight schedule if user hasn't generated an AI daily plan yet
    const dueTodayPending = allTasks.filter(
      (t) =>
        t.status === "pending" &&
        (isTaskOverdue(t.dueDate, t.status) || isTaskDueToday(t.dueDate))
    );

    return NextResponse.json({
      user: auth.user,
      aiStatus: getAiConfigStatus(),
      stats,
      weeklyChart,
      focusTasks,
      completedRecent,
      todayPlan,
      dueTodayCount: dueTodayPending.length,
      unreadNotifications: unreadRows.length,
      recentGoals,
    });
  } catch (err) {
    console.error("[dashboard GET] error:", err);
    return NextResponse.json(
      { error: "Failed to load dashboard overview." },
      { status: 500 }
    );
  }
}
