import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import { requireApiUser } from "@/lib/auth";
import { computeTaskStats } from "@/lib/analytics";
import { createNotification, syncUserNotifications } from "@/lib/notifications";
import { parseDueDateInput } from "@/lib/utils";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

const patchTaskSchema = z.object({
  title: z.string().trim().min(1, "Title cannot be empty.").max(160).optional(),
  description: z.string().trim().max(1500).optional(),
  category: z.string().trim().min(1).max(40).optional(),
  priority: z.enum(["high", "medium", "low"]).optional(),
  status: z.enum(["pending", "completed"]).optional(),
  dueDate: z.string().nullable().optional(),
  estimatedMinutes: z.coerce.number().int().min(5).max(600).optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid task ID." }, { status: 400 });
  }

  const [task] = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.userId, auth.user.id)))
    .limit(1);

  if (!task) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }

  return NextResponse.json({ task });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid task ID." }, { status: 400 });
  }

  try {
    const body = await req.json().catch(() => null);
    const parsed = patchTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid task updates." },
        { status: 400 }
      );
    }

    const [existing] = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, auth.user.id)))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    const data = parsed.data;
    const updates: Partial<typeof tasks.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (data.title !== undefined) updates.title = data.title;
    if (data.description !== undefined) updates.description = data.description;
    if (data.category !== undefined) updates.category = data.category;
    if (data.priority !== undefined) updates.priority = data.priority;
    if (data.estimatedMinutes !== undefined)
      updates.estimatedMinutes = data.estimatedMinutes;
    if (data.dueDate !== undefined) {
      updates.dueDate = parseDueDateInput(data.dueDate);
    }

    const newlyCompleted =
      data.status === "completed" && existing.status !== "completed";

    if (data.status !== undefined) {
      updates.status = data.status;
      updates.completedAt = data.status === "completed" ? new Date() : null;
    }

    const [updated] = await db
      .update(tasks)
      .set(updates)
      .where(and(eq(tasks.id, id), eq(tasks.userId, auth.user.id)))
      .returning();

    const allTasks = await db
      .select()
      .from(tasks)
      .where(eq(tasks.userId, auth.user.id));

    const stats = computeTaskStats(allTasks, auth.user.dailyGoal);

    if (newlyCompleted) {
      await createNotification({
        userId: auth.user.id,
        taskId: updated.id,
        type: "completed",
        title: `Completed: ${updated.title}`,
        message: `Nice work! ${stats.completedToday} of ${auth.user.dailyGoal} daily target tasks finished (${stats.productivityPercentage}% overall productivity).`,
      }).catch(() => {});
    } else if (data.dueDate !== undefined) {
      await syncUserNotifications(auth.user.id).catch(() => {});
    }

    return NextResponse.json({ task: updated, stats });
  } catch (err) {
    console.error("[tasks PATCH] error:", err);
    return NextResponse.json(
      { error: "Failed to update task." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid task ID." }, { status: 400 });
  }

  try {
    const [deleted] = await db
      .delete(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, auth.user.id)))
      .returning({ id: tasks.id });

    if (!deleted) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    const allTasks = await db
      .select()
      .from(tasks)
      .where(eq(tasks.userId, auth.user.id));

    return NextResponse.json({
      ok: true,
      deletedId: deleted.id,
      stats: computeTaskStats(allTasks, auth.user.dailyGoal),
    });
  } catch (err) {
    console.error("[tasks DELETE] error:", err);
    return NextResponse.json(
      { error: "Failed to delete task." },
      { status: 500 }
    );
  }
}
