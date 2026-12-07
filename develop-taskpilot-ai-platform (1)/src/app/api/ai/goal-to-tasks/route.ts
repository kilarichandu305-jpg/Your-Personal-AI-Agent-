import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { goalPlans, tasks } from "@/db/schema";
import { requireApiUser } from "@/lib/auth";
import { generateGoalToTasks, getAiConfigStatus } from "@/lib/ai";

export const dynamic = "force-dynamic";

const generateGoalSchema = z.object({
  goalPrompt: z
    .string()
    .trim()
    .min(6, "Please describe your goal in a little more detail (at least 6 characters).")
    .max(600, "Goal prompt must be under 600 characters."),
  timeframeDays: z.coerce.number().int().min(1).max(180).optional().default(15),
  focusHoursPerDay: z.coerce.number().min(0.5).max(14).optional().default(3),
});

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    const history = await db
      .select()
      .from(goalPlans)
      .where(eq(goalPlans.userId, auth.user.id))
      .orderBy(desc(goalPlans.createdAt))
      .limit(15);

    return NextResponse.json({
      plans: history,
      aiStatus: getAiConfigStatus(),
    });
  } catch (err) {
    console.error("[ai/goal-to-tasks GET] error:", err);
    return NextResponse.json(
      { error: "Failed to load saved goal plans." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const parsed = generateGoalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid goal request." },
        { status: 400 }
      );
    }

    const { goalPrompt, timeframeDays, focusHoursPerDay } = parsed.data;

    const existingPending = await db
      .select({ title: tasks.title })
      .from(tasks)
      .where(and(eq(tasks.userId, auth.user.id), eq(tasks.status, "pending")))
      .limit(15);

    const result = await generateGoalToTasks({
      goalPrompt,
      timeframeDays,
      focusHoursPerDay,
      existingTaskTitles: existingPending.map((t) => t.title),
    });

    const [saved] = await db
      .insert(goalPlans)
      .values({
        userId: auth.user.id,
        goalPrompt,
        timeframeDays: result.data.timeframeDays,
        summary: result.data.summary,
        strategyTips: result.data.strategyTips,
        generatedTasks: result.data.tasks,
        addedCount: 0,
        usedAiMode: result.mode,
      })
      .returning();

    return NextResponse.json(
      {
        plan: saved,
        mode: result.mode,
        provider: result.provider,
        model: result.model,
        notice: result.notice ?? null,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[ai/goal-to-tasks POST] error:", err);
    return NextResponse.json(
      { error: "Failed to generate AI goal plan. Please try again." },
      { status: 500 }
    );
  }
}
