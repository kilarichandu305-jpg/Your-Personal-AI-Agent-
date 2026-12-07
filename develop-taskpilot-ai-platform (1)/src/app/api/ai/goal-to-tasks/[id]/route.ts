import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { goalPlans } from "@/db/schema";
import { requireApiUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid goal plan ID." }, { status: 400 });
  }

  const [deleted] = await db
    .delete(goalPlans)
    .where(and(eq(goalPlans.id, id), eq(goalPlans.userId, auth.user.id)))
    .returning({ id: goalPlans.id });

  if (!deleted) {
    return NextResponse.json({ error: "Goal plan not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
