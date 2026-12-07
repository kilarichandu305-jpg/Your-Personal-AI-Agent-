import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { notifications, users } from "@/db/schema";
import {
  attachSessionCookie,
  createSessionToken,
  hashPassword,
  sanitizeUser,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80, "Full name is too long."),
  email: z.string().trim().toLowerCase().email("Please enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(100, "Password is too long."),
  roleTitle: z.string().trim().max(80).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid signup details." },
        { status: 400 }
      );
    }

    const { name, email, password, roleTitle } = parsed.data;

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Try signing in." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const [created] = await db
      .insert(users)
      .values({
        name,
        email,
        passwordHash,
        roleTitle: roleTitle && roleTitle.length > 0 ? roleTitle : "Student & Builder",
        dailyGoal: 5,
        workStartHour: 9,
        workEndHour: 21,
        focusMinutes: 50,
      })
      .returning();

    // Welcome daily reminder notification for the new personal workspace
    await db.insert(notifications).values({
      userId: created.id,
      type: "daily_reminder",
      title: `Welcome to TaskPilot AI, ${name.split(" ")[0]}!`,
      message:
        "Add your first task or visit AI Goal Generator to automatically turn any study or project goal into a prioritized roadmap.",
      isRead: false,
    });

    const token = await createSessionToken(created.id, created.email);
    const res = NextResponse.json(
      { user: sanitizeUser(created) },
      { status: 201 }
    );
    attachSessionCookie(res, token, req);
    return res;
  } catch (err) {
    console.error("[auth/signup] error:", err);
    return NextResponse.json(
      { error: "Unable to create account right now. Please try again." },
      { status: 500 }
    );
  }
}
