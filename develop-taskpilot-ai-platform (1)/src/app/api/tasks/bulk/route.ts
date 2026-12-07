import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { goalPlans, tasks } from "@/db/schema";
import { requireApiUser } from "@/lib/auth";
import { createNotification, syncUserNotifications } from "@/lib/notifications";
import { parseDueDateInput } from "@/lib/utils";

export const dynamic = "force-dynamic";

const bulkItemSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1500).optional().default(""),
  category: z.string().trim().min(1).max(40).optional().default("General"),
  priority: z.enum(["high", "medium", "low"]).optional().default("medium"),
  dueDate: z.string().nullable().optional(),
  estimatedMinutes: z.coerce.number().int().min(5).max(600).optional().default(45),
});

const bulkSchema = z.object({
  goalPlanId: z.string().uuid().optional().nullable(),
  source: z.enum(["ai_goal", "ai_chat", "manual"]).optional().default("ai_goal"),
  tasks: z.array(bulkItemSchema).min(1, "Select at least one task to add.").max(25),
});

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const parsed = bulkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid task batch." },
        { status: 400 }
      );
    }

    const { goalPlanId, source, tasks: items } = parsed.data;

    let verifiedGoalPlanId: string | null = null;
    if (goalPlanId) {
      const [plan] = await db
        .select()
        .from(goalPlans)
        .where(and(eq(goalPlans.id, goalPlanId), eq(goalPlans.userId, auth.user.id)))
        .limit(1);

      if (plan) {
        verifiedGoalPlanId = plan.id;
        const addedIds = new Set(items.map((it) => it.id).filter(Boolean));
        const addedTitles = new Set(items.map((it) => it.title.toLowerCase()));
        const updatedGenerated = plan.generatedTasks.map((gt) =>
          addedIds.has(gt.id) || addedTitles.has(gt.title.toLowerCase())
            ? { ...gt, addedToDashboard: true }
            : gt
        );
        const newAddedCount = updatedGenerated.filter((g) => g.addedToDashboard).length;
        await db
          .update(goalPlans)
          .set({
            generatedTasks: updatedGenerated,
            addedCount: Math.max(plan.addedCount, newAddedCount),
          })
          .where(eq(goalPlans.id, plan.id));
      }
    }

    const inserted = await db
      .insert(tasks)
      .values(
        items.map((item) => ({
          userId: auth.user.id,
          title: item.title,
          description: item.description,
          category: item.category,
          priority: item.priority,
          status: "pending" as const,
          dueDate: parseDueDateInput(item.dueDate),
          estimatedMinutes: item.estimatedMinutes,
          source,
          goalPlanId: verifiedGoalPlanId,
        }))
      )
      .returning();

    await createNotification({
      userId: auth.user.id,
      type: "ai_plan",
      title: `Added ${inserted.length} AI Task${inserted.length === 1 ? "" : "s"}`,
      message:
        inserted.length === 1
          ? `"${inserted[0].title}" was added directly to your dashboard.`
          : `${inserted.length} tasks were imported to your dashboard and prioritized automatically.`,
    });

    await syncUserNotifications(auth.user.id).catch(() => {});

    return NextResponse.json(
      { tasks: inserted, addedCount: inserted.length },
      { status: 201 }
    );
  } catch (err) {
    console.error("[tasks/bulk POST] error:", err);
    return NextResponse.json(
      { error: "Could not add tasks to dashboard." },
      { status: 500 }
    );
  }
}
