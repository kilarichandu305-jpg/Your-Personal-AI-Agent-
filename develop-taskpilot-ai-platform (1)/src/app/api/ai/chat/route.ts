import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { chatMessages, tasks } from "@/db/schema";
import { requireApiUser } from "@/lib/auth";
import { generateAssistantChatReply, getAiConfigStatus } from "@/lib/ai";
import { computeTaskStats } from "@/lib/analytics";

export const dynamic = "force-dynamic";

const sendChatSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Please enter a message.")
    .max(1500, "Message must be 1,500 characters or less."),
});

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    const [messages, allTasks] = await Promise.all([
      db
        .select()
        .from(chatMessages)
        .where(eq(chatMessages.userId, auth.user.id))
        .orderBy(asc(chatMessages.createdAt))
        .limit(60),
      db.select().from(tasks).where(eq(tasks.userId, auth.user.id)),
    ]);

    return NextResponse.json({
      messages,
      stats: computeTaskStats(allTasks, auth.user.dailyGoal),
      aiStatus: getAiConfigStatus(),
    });
  } catch (err) {
    console.error("[ai/chat GET] error:", err);
    return NextResponse.json(
      { error: "Failed to load chat history." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const parsed = sendChatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid message." },
        { status: 400 }
      );
    }

    const userText = parsed.data.message;

    const [historyRows, allTasks] = await Promise.all([
      db
        .select()
        .from(chatMessages)
        .where(eq(chatMessages.userId, auth.user.id))
        .orderBy(asc(chatMessages.createdAt))
        .limit(30),
      db.select().from(tasks).where(eq(tasks.userId, auth.user.id)),
    ]);

    const [savedUserMsg] = await db
      .insert(chatMessages)
      .values({
        userId: auth.user.id,
        role: "user",
        content: userText,
        suggestedTasks: null,
        usedAiMode: "live",
      })
      .returning();

    const aiRes = await generateAssistantChatReply({
      message: userText,
      history: historyRows.map((h) => ({
        role: h.role === "user" ? "user" : "assistant",
        content: h.content,
      })),
      allTasks,
      user: auth.user,
    });

    const [savedAssistantMsg] = await db
      .insert(chatMessages)
      .values({
        userId: auth.user.id,
        role: "assistant",
        content: aiRes.data.reply,
        suggestedTasks: aiRes.data.suggestedTasks,
        usedAiMode: aiRes.mode,
      })
      .returning();

    return NextResponse.json(
      {
        userMessage: savedUserMsg,
        assistantMessage: savedAssistantMsg,
        mode: aiRes.mode,
        provider: aiRes.provider,
        model: aiRes.model,
        notice: aiRes.notice ?? null,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[ai/chat POST] error:", err);
    return NextResponse.json(
      { error: "Unable to get a response from TaskPilot AI Assistant." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    await db
      .delete(chatMessages)
      .where(eq(chatMessages.userId, auth.user.id));

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[ai/chat DELETE] error:", err);
    return NextResponse.json(
      { error: "Failed to clear conversation." },
      { status: 500 }
    );
  }
}
