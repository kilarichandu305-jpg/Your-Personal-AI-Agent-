import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import { requireApiUser } from "@/lib/auth";
import { buildFullAnalytics } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    const rawRange = searchParams.get("range");
    const range: "7d" | "14d" | "30d" =
      rawRange === "7d" || rawRange === "30d" ? rawRange : "14d";

    const allTasks = await db
      .select()
      .from(tasks)
      .where(eq(tasks.userId, auth.user.id));

    const payload = buildFullAnalytics(allTasks, auth.user.dailyGoal, range);
    return NextResponse.json(payload);
  } catch (err) {
    console.error("[analytics GET] error:", err);
    return NextResponse.json(
      { error: "Failed to compute productivity analytics." },
      { status: 500 }
    );
  }
}
