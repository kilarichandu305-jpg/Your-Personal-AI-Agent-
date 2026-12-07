import {
  format,
  isSameDay,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
  endOfWeek,
  endOfMonth,
  isWithinInterval,
} from "date-fns";
import type { TaskRow } from "@/db/schema";
import { isTaskDueToday, isTaskOverdue } from "./utils";

export interface DashboardStats {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  dueTodayTasks: number;
  completedToday: number;
  highPriorityPending: number;
  productivityPercentage: number;
  dailyGoalProgress: number;
  currentStreakDays: number;
  focusMinutesPlannedToday: number;
}

export function computeTaskStats(
  allTasks: TaskRow[],
  dailyGoal = 5
): DashboardStats {
  const now = new Date();
  const totalTasks = allTasks.length;
  const completedRows = allTasks.filter((t) => t.status === "completed");
  const pendingRows = allTasks.filter((t) => t.status === "pending");

  const completedTasks = completedRows.length;
  const pendingTasks = pendingRows.length;
  const overdueTasks = pendingRows.filter((t) =>
    isTaskOverdue(t.dueDate, t.status)
  ).length;
  const dueTodayRows = pendingRows.filter((t) => isTaskDueToday(t.dueDate));
  const dueTodayTasks = dueTodayRows.length;
  const highPriorityPending = pendingRows.filter(
    (t) => t.priority === "high"
  ).length;

  const completedToday = completedRows.filter((t) =>
    t.completedAt ? isSameDay(new Date(t.completedAt), now) : false
  ).length;

  const productivityPercentage =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const safeGoal = Math.max(1, dailyGoal);
  const dailyGoalProgress = Math.min(
    100,
    Math.round((completedToday / safeGoal) * 100)
  );

  // Calculate consecutive active completion streak ending today or yesterday
  const completionDays = new Set(
    completedRows
      .filter((t) => t.completedAt)
      .map((t) => format(new Date(t.completedAt!), "yyyy-MM-dd"))
  );

  let currentStreakDays = 0;
  let probe = startOfDay(now);
  if (!completionDays.has(format(probe, "yyyy-MM-dd"))) {
    probe = subDays(probe, 1);
  }
  while (completionDays.has(format(probe, "yyyy-MM-dd"))) {
    currentStreakDays += 1;
    probe = subDays(probe, 1);
    if (currentStreakDays > 365) break;
  }

  const focusMinutesPlannedToday = dueTodayRows.reduce(
    (sum, t) => sum + (t.estimatedMinutes || 30),
    0
  );

  return {
    totalTasks,
    completedTasks,
    pendingTasks,
    overdueTasks,
    dueTodayTasks,
    completedToday,
    highPriorityPending,
    productivityPercentage,
    dailyGoalProgress,
    currentStreakDays,
    focusMinutesPlannedToday,
  };
}

export function buildWeeklyChartSeries(allTasks: TaskRow[], days = 7) {
  const now = new Date();
  const series = [];

  for (let i = days - 1; i >= 0; i--) {
    const day = startOfDay(subDays(now, i));
    const label = days <= 7 ? format(day, "EEE") : format(day, "MMM d");
    const fullDate = format(day, "MMM d, yyyy");

    const completed = allTasks.filter(
      (t) =>
        t.status === "completed" &&
        t.completedAt &&
        isSameDay(new Date(t.completedAt), day)
    ).length;

    const created = allTasks.filter((t) =>
      isSameDay(new Date(t.createdAt), day)
    ).length;

    const due = allTasks.filter(
      (t) => t.dueDate && isSameDay(new Date(t.dueDate), day)
    ).length;

    const focusMinutes = allTasks
      .filter(
        (t) =>
          t.status === "completed" &&
          t.completedAt &&
          isSameDay(new Date(t.completedAt), day)
      )
      .reduce((acc, t) => acc + (t.estimatedMinutes || 30), 0);

    const denom = Math.max(1, completed + Math.max(0, due - completed));
    const score =
      completed === 0 && due === 0
        ? 0
        : Math.min(100, Math.round((completed / denom) * 100));

    series.push({
      label,
      fullDate,
      completed,
      created,
      due,
      pending: Math.max(0, due - completed),
      focusHours: Math.round((focusMinutes / 60) * 10) / 10,
      score,
    });
  }

  return series;
}

export function buildFullAnalytics(
  allTasks: TaskRow[],
  dailyGoal = 5,
  range: "7d" | "14d" | "30d" = "14d"
) {
  const stats = computeTaskStats(allTasks, dailyGoal);
  const now = new Date();

  const dailyCount = range === "7d" ? 7 : range === "30d" ? 30 : 14;
  const dailyCompletion = buildWeeklyChartSeries(allTasks, dailyCount);

  // Last 6 calendar weeks
  const weeklyProductivity = [];
  for (let w = 5; w >= 0; w--) {
    const wkStart = startOfWeek(subWeeks(now, w), { weekStartsOn: 1 });
    const wkEnd = endOfWeek(subWeeks(now, w), { weekStartsOn: 1 });

    const completed = allTasks.filter(
      (t) =>
        t.status === "completed" &&
        t.completedAt &&
        isWithinInterval(new Date(t.completedAt), { start: wkStart, end: wkEnd })
    ).length;

    const scheduled = allTasks.filter(
      (t) =>
        t.dueDate &&
        isWithinInterval(new Date(t.dueDate), { start: wkStart, end: wkEnd })
    ).length;

    const base = Math.max(completed, scheduled);
    const rate = base > 0 ? Math.round((completed / base) * 100) : 0;

    weeklyProductivity.push({
      week: w === 0 ? "This Wk" : format(wkStart, "MMM d"),
      rangeLabel: `${format(wkStart, "MMM d")} – ${format(wkEnd, "MMM d")}`,
      completed,
      scheduled,
      pending: Math.max(0, scheduled - completed),
      productivity: rate,
    });
  }

  // Last 6 months
  const monthlyProductivity = [];
  for (let m = 5; m >= 0; m--) {
    const moStart = startOfMonth(subMonths(now, m));
    const moEnd = endOfMonth(subMonths(now, m));

    const completed = allTasks.filter(
      (t) =>
        t.status === "completed" &&
        t.completedAt &&
        isWithinInterval(new Date(t.completedAt), { start: moStart, end: moEnd })
    ).length;

    const total = allTasks.filter(
      (t) =>
        isWithinInterval(new Date(t.createdAt), { start: moStart, end: moEnd }) ||
        (t.dueDate &&
          isWithinInterval(new Date(t.dueDate), { start: moStart, end: moEnd }))
    ).length;

    const focusMinutes = allTasks
      .filter(
        (t) =>
          t.status === "completed" &&
          t.completedAt &&
          isWithinInterval(new Date(t.completedAt), { start: moStart, end: moEnd })
      )
      .reduce((acc, t) => acc + (t.estimatedMinutes || 30), 0);

    const rate = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;

    monthlyProductivity.push({
      month: format(moStart, "MMM"),
      fullMonth: format(moStart, "MMMM yyyy"),
      completed,
      total: Math.max(total, completed),
      pending: Math.max(0, total - completed),
      focusHours: Math.round((focusMinutes / 60) * 10) / 10,
      productivity: rate,
    });
  }

  // Completed vs Pending vs Overdue Donut
  const onTrackPending = Math.max(0, stats.pendingTasks - stats.overdueTasks);
  const statusBreakdown = [
    { name: "Completed", value: stats.completedTasks, color: "#10B981" },
    { name: "Pending (On Track)", value: onTrackPending, color: "#3B82F6" },
    { name: "Overdue", value: stats.overdueTasks, color: "#F43F5E" },
  ];

  // Category Breakdown
  const catMap = new Map<
    string,
    { category: string; completed: number; pending: number; total: number }
  >();
  for (const t of allTasks) {
    const key = t.category || "General";
    const entry = catMap.get(key) ?? {
      category: key,
      completed: 0,
      pending: 0,
      total: 0,
    };
    entry.total += 1;
    if (t.status === "completed") entry.completed += 1;
    else entry.pending += 1;
    catMap.set(key, entry);
  }
  const categoryBreakdown = Array.from(catMap.values())
    .map((c) => ({
      ...c,
      rate: c.total > 0 ? Math.round((c.completed / c.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  // Priority Breakdown
  const priorityOrder: Array<{ key: string; label: string; color: string }> = [
    { key: "high", label: "High", color: "#F43F5E" },
    { key: "medium", label: "Medium", color: "#F59E0B" },
    { key: "low", label: "Low", color: "#38BDF8" },
  ];
  const priorityBreakdown = priorityOrder.map((p) => {
    const matching = allTasks.filter((t) => t.priority === p.key);
    const completed = matching.filter((t) => t.status === "completed").length;
    const pending = matching.length - completed;
    return {
      priority: p.label,
      color: p.color,
      total: matching.length,
      completed,
      pending,
      rate:
        matching.length > 0 ? Math.round((completed / matching.length) * 100) : 0,
    };
  });

  // Total completed in selected window
  const completedInRange = dailyCompletion.reduce(
    (sum, d) => sum + d.completed,
    0
  );
  const avgPerDay = Math.round((completedInRange / dailyCount) * 10) / 10;
  const totalFocusHoursCompleted =
    Math.round(
      (allTasks
        .filter((t) => t.status === "completed")
        .reduce((sum, t) => sum + (t.estimatedMinutes || 30), 0) /
        60) *
        10
    ) / 10;

  // Smart narrative insights
  const topCat = categoryBreakdown[0];
  const bestDay = [...dailyCompletion].sort(
    (a, b) => b.completed - a.completed
  )[0];
  const insights: string[] = [];

  if (stats.totalTasks === 0) {
    insights.push(
      "Create your first tasks or run the AI Goal Generator to start tracking daily and weekly momentum."
    );
  } else {
    insights.push(
      `Your overall completion rate stands at ${stats.productivityPercentage}% (${stats.completedTasks} of ${stats.totalTasks} tasks finished), totaling ~${totalFocusHoursCompleted}h of completed focus work.`
    );
    if (bestDay && bestDay.completed > 0) {
      insights.push(
        `Peak execution in the last ${dailyCount} days was on ${bestDay.fullDate} with ${bestDay.completed} task${
          bestDay.completed === 1 ? "" : "s"
        } closed.`
      );
    }
    if (topCat) {
      insights.push(
        `${topCat.category} is your largest workload category (${topCat.total} tasks, ${topCat.rate}% completion rate).`
      );
    }
    if (stats.overdueTasks > 0) {
      insights.push(
        `You have ${stats.overdueTasks} overdue task${
          stats.overdueTasks === 1 ? "" : "s"
        } — resolving them first will boost your on-time reliability score immediately.`
      );
    } else {
      insights.push(
        "Zero overdue tasks! Your deadline hygiene is in the top tier."
      );
    }
  }

  return {
    range,
    stats,
    summary: {
      completedInRange,
      avgPerDay,
      totalFocusHoursCompleted,
      onTimeRate:
        stats.totalTasks > 0
          ? Math.max(
              0,
              Math.round(
                ((stats.totalTasks - stats.overdueTasks) / stats.totalTasks) * 100
              )
            )
          : 100,
    },
    dailyCompletion,
    weeklyProductivity,
    monthlyProductivity,
    statusBreakdown,
    categoryBreakdown,
    priorityBreakdown,
    insights,
  };
}
