import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import { requireApiUser } from "@/lib/auth";
import { computeTaskStats } from "@/lib/analytics";
import { syncUserNotifications } from "@/lib/notifications";
import {
  isTaskDueToday,
  isTaskOverdue,
  parseDueDateInput,
} from "@/lib/utils";

export const dynamic = "force-dynamic";

const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required.")
    .max(160, "Task title must be 160 characters or less."),
  description: z.string().trim().max(1500).optional().default(""),
  category: z.string().trim().min(1).max(40).optional().default("General"),
  priority: z.enum(["high", "medium", "low"]).optional().default("medium"),
  dueDate: z.string().nullable().optional(),
  estimatedMinutes: z.coerce.number().int().min(5).max(600).optional().default(45),
  source: z.enum(["manual", "ai_goal", "ai_chat"]).optional().default("manual"),
});

const priorityRank: Record<string, number> = { high: 0, medium: 1, low: 2 };

export async function GET(req: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const status = (searchParams.get("status") || "all").toLowerCase();
    const priority = (searchParams.get("priority") || "all").toLowerCase();
    const category = (searchParams.get("category") || "all").trim();
    const sort = (searchParams.get("sort") || "due_asc").toLowerCase();

    const allTasks = await db
      .select()
      .from(tasks)
      .where(eq(tasks.userId, auth.user.id))
      .orderBy(desc(tasks.createdAt));

    let filtered = allTasks;

    if (status === "pending") {
      filtered = filtered.filter((t) => t.status === "pending");
    } else if (status === "completed") {
      filtered = filtered.filter((t) => t.status === "completed");
    } else if (status === "overdue") {
      filtered = filtered.filter((t) => isTaskOverdue(t.dueDate, t.status));
    } else if (status === "today") {
      filtered = filtered.filter(
        (t) => t.status === "pending" && isTaskDueToday(t.dueDate)
      );
    }

    if (priority !== "all" && ["high", "medium", "low"].includes(priority)) {
      filtered = filtered.filter((t) => t.priority === priority);
    }

    if (category !== "all" && category.length > 0) {
      filtered = filtered.filter(
        (t) => t.category.toLowerCase() === category.toLowerCase()
      );
    }

    if (search.length > 0) {
      filtered = filtered.filter(
        (t) =>
          t.title.toLowerCase().includes(search) ||
          t.description.toLowerCase().includes(search) ||
          t.category.toLowerCase().includes(search)
      );
    }

    filtered = [...filtered].sort((a, b) => {
      if (sort === "newest") {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sort === "priority") {
        const pr = (priorityRank[a.priority] ?? 1) - (priorityRank[b.priority] ?? 1);
        if (pr !== 0) return pr;
        const da = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        const dbTime = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        return da - dbTime;
      }
      if (sort === "title") {
        return a.title.localeCompare(b.title);
      }
      // Default: due_asc (pending first, earliest due date first)
      if (a.status !== b.status) {
        return a.status === "pending" ? -1 : 1;
      }
      const da = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      const dbTime = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      if (da !== dbTime) return da - dbTime;
      return (priorityRank[a.priority] ?? 1) - (priorityRank[b.priority] ?? 1);
    });

    const stats = computeTaskStats(allTasks, auth.user.dailyGoal);
    const categories = Array.from(new Set(allTasks.map((t) => t.category))).sort();

    return NextResponse.json({
      tasks: filtered,
      stats,
      categories,
      totalMatched: filtered.length,
    });
  } catch (err) {
    console.error("[tasks GET] error:", err);
    return NextResponse.json(
      { error: "Failed to load tasks." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const parsed = createTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid task input." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const dueDate = parseDueDateInput(data.dueDate);

    const [created] = await db
      .insert(tasks)
      .values({
        userId: auth.user.id,
        title: data.title,
        description: data.description,
        category: data.category,
        priority: data.priority,
        status: "pending",
        dueDate,
        estimatedMinutes: data.estimatedMinutes,
        source: data.source,
      })
      .returning();

    await syncUserNotifications(auth.user.id).catch(() => {});

    const allTasks = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.userId, auth.user.id)));

    return NextResponse.json(
      {
        task: created,
        stats: computeTaskStats(allTasks, auth.user.dailyGoal),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[tasks POST] error:", err);
    return NextResponse.json(
      { error: "Failed to create task." },
      { status: 500 }
    );
  }
}
