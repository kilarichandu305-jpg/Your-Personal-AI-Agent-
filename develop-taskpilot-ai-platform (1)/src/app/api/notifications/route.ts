import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireApiUser } from "@/lib/auth";
import { syncUserNotifications } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    const shouldSync = searchParams.get("sync") !== "false";
    const filter = (searchParams.get("type") || "all").toLowerCase();

    if (shouldSync) {
      await syncUserNotifications(auth.user.id).catch(() => {});
    }

    const all = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, auth.user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(80);

    const unreadCount = all.filter((n) => !n.isRead).length;
    const filtered =
      filter === "all"
        ? all
        : filter === "unread"
        ? all.filter((n) => !n.isRead)
        : all.filter((n) => n.type === filter);

    return NextResponse.json({
      notifications: filtered,
      unreadCount,
      totalCount: all.length,
    });
  } catch (err) {
    console.error("[notifications GET] error:", err);
    return NextResponse.json(
      { error: "Failed to load notifications." },
      { status: 500 }
    );
  }
}

export async function PATCH() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(
        and(eq(notifications.userId, auth.user.id), eq(notifications.isRead, false))
      );

    return NextResponse.json({ ok: true, unreadCount: 0 });
  } catch (err) {
    console.error("[notifications PATCH all] error:", err);
    return NextResponse.json(
      { error: "Failed to mark notifications read." },
      { status: 500 }
    );
  }
}
