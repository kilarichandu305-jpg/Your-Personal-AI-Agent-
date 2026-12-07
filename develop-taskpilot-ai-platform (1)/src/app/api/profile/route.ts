import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  hashPassword,
  requireApiUser,
  sanitizeUser,
  verifyPassword,
} from "@/lib/auth";
import { DEMO_EMAIL } from "@/lib/seed-demo";

export const dynamic = "force-dynamic";

const profilePatchSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80).optional(),
  roleTitle: z.string().trim().min(1).max(80).optional(),
  dailyGoal: z.coerce.number().int().min(1).max(30).optional(),
  workStartHour: z.coerce.number().int().min(4).max(16).optional(),
  workEndHour: z.coerce.number().int().min(12).max(23).optional(),
  focusMinutes: z.coerce.number().int().min(15).max(120).optional(),
  currentPassword: z.string().optional(),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters.")
    .max(100)
    .optional(),
});

export async function PATCH(req: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const parsed = profilePatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile data." },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (
      data.workStartHour !== undefined &&
      data.workEndHour !== undefined &&
      data.workEndHour <= data.workStartHour + 1
    ) {
      return NextResponse.json(
        { error: "Work end hour must be at least 2 hours after start hour." },
        { status: 400 }
      );
    }

    const updates: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (data.name !== undefined) updates.name = data.name;
    if (data.roleTitle !== undefined) updates.roleTitle = data.roleTitle;
    if (data.dailyGoal !== undefined) updates.dailyGoal = data.dailyGoal;
    if (data.workStartHour !== undefined) updates.workStartHour = data.workStartHour;
    if (data.workEndHour !== undefined) updates.workEndHour = data.workEndHour;
    if (data.focusMinutes !== undefined) updates.focusMinutes = data.focusMinutes;

    if (data.newPassword) {
      if (auth.user.email === DEMO_EMAIL) {
        return NextResponse.json(
          { error: "Password changes are disabled for the shared Demo Account. Create a free personal account to change passwords." },
          { status: 400 }
        );
      }
      if (!data.currentPassword) {
        return NextResponse.json(
          { error: "Please enter your current password to set a new one." },
          { status: 400 }
        );
      }
      const [dbUser] = await db
        .select()
        .from(users)
        .where(eq(users.id, auth.user.id))
        .limit(1);

      if (!dbUser || !(await verifyPassword(data.currentPassword, dbUser.passwordHash))) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 400 }
        );
      }
      updates.passwordHash = await hashPassword(data.newPassword);
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, auth.user.id))
      .returning();

    return NextResponse.json({ user: sanitizeUser(updated) });
  } catch (err) {
    console.error("[profile PATCH] error:", err);
    return NextResponse.json(
      { error: "Could not update profile." },
      { status: 500 }
    );
  }
}
