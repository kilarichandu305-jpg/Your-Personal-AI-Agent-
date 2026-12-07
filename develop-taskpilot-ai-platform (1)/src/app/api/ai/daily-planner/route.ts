import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { format } from "date-fns";
import { z } from "zod";
import { db } from "@/db";
import { dailyPlans, tasks } from "@/db/schema";
import { requireApiUser } from "@/lib/auth";
import { generateDailySchedule, getAiConfigStatus } from "@/lib/ai";
import { isTaskDueToday, isTaskOverdue } from "@/lib/utils";

export const dynamic = "force-dynamic";

const dailyPlanRequestSchema = z.object({
  planDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD.")
    .optional(),
  focusNote: z.string().trim().max(300).optional().default(""),
});

export async function GET(req: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    const planDate =
      searchParams.get("date") && /^\d{4}-\d{2}-\d{2}$/.test(searchParams.get("date")!)
        ? searchParams.get("date")!
        : format(new Date(), "yyyy-MM-dd");

    const [allTasks, planRows, recentPlans] = await Promise.all([
      db.select().from(tasks).where(eq(tasks.userId, auth.user.id)),
      db
        .select()
        .from(dailyPlans)
        .where(
          and(eq(dailyPlans.userId, auth.user.id), eq(dailyPlans.planDate, planDate))
        )
        .orderBy(desc(dailyPlans.createdAt))
        .limit(1),
      db
        .select({
          id: dailyPlans.id,
          planDate: dailyPlans.planDate,
          usedAiMode: dailyPlans.usedAiMode,
          createdAt: dailyPlans.createdAt,
        })
        .from(dailyPlans)
        .where(eq(dailyPlans.userId, auth.user.id))
        .orderBy(desc(dailyPlans.createdAt))
        .limit(7),
    ]);

    const statusById = new Map(allTasks.map((t) => [t.id, t.status]));
    const pendingTasks = allTasks.filter((t) => t.status === "pending");
    const overdueTasks = pendingTasks.filter((t) =>
      isTaskOverdue(t.dueDate, t.status)
    );
    const dueTodayTasks = pendingTasks.filter((t) => isTaskDueToday(t.dueDate));

    const currentPlan = planRows[0]
      ? {
          ...planRows[0],
          blocks: planRows[0].blocks.map((b) => ({
            ...b,
            taskCompleted: b.taskId
              ? statusById.get(b.taskId) === "completed"
              : false,
          })),
        }
      : null;

    return NextResponse.json({
      planDate,
      plan: currentPlan,
      recentPlans,
      taskCounts: {
        pending: pendingTasks.length,
        overdue: overdueTasks.length,
        dueToday: dueTodayTasks.length,
        highPriority: pendingTasks.filter((t) => t.priority === "high").length,
      },
      pendingTasks: pendingTasks.slice(0, 12),
      aiStatus: getAiConfigStatus(),
    });
  } catch (err) {
    console.error("[ai/daily-planner GET] error:", err);
    return NextResponse.json(
      { error: "Failed to load daily planner." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => ({}));
    const parsed = dailyPlanRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request." },
        { status: 400 }
      );
    }

    const planDate = parsed.data.planDate || format(new Date(), "yyyy-MM-dd");
    const focusNote = parsed.data.focusNote || "";

    const pendingTasks = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.userId, auth.user.id), eq(tasks.status, "pending")));

    const result = await generateDailySchedule({
      pendingTasks,
      user: auth.user,
      planDate,
      focusNote,
    });

    const [saved] = await db
      .insert(dailyPlans)
      .values({
        userId: auth.user.id,
        planDate,
        summary: result.data.summary,
        focusTip: result.data.focusTip,
        energyPeak: result.data.energyPeak,
        focusNote,
        blocks: result.data.blocks,
        usedAiMode: result.mode,
      })
      .returning();

    return NextResponse.json(
      {
        plan: {
          ...saved,
          blocks: saved.blocks.map((b) => ({ ...b, taskCompleted: false })),
        },
        mode: result.mode,
        provider: result.provider,
        model: result.model,
        notice: result.notice ?? null,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[ai/daily-planner POST] error:", err);
    return NextResponse.json(
      { error: "Failed to generate daily schedule." },
      { status: 500 }
    );
  }
}
