import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import crypto from "crypto";
import { db } from "@/db";
import { users, type UserRow } from "@/db/schema";

export const SESSION_COOKIE_NAME = "taskpilot_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  avatarUrl: string | null;
  dailyGoal: number;
  workStartHour: number;
  workEndHour: number;
  focusMinutes: number;
  createdAt: string;
}

function getSecretKey(): Uint8Array {
  const configured = process.env.SESSION_SECRET || process.env.JWT_SECRET;
  if (configured && configured.length >= 16) {
    return new TextEncoder().encode(configured);
  }
  // Deterministic fallback derived from DATABASE_URL (server-only) for seamless local preview boot
  const seed = process.env.DATABASE_URL || "taskpilot-ai-local-session-seed";
  const digest = crypto
    .createHash("sha256")
    .update(`taskpilot-jwt-v1:${seed}`)
    .digest("hex");
  return new TextEncoder().encode(digest);
}

export function sanitizeUser(user: UserRow): SafeUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roleTitle: user.roleTitle,
    avatarUrl: user.avatarUrl,
    dailyGoal: user.dailyGoal,
    workStartHour: user.workStartHour,
    workEndHour: user.workEndHour,
    focusMinutes: user.focusMinutes,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export async function createSessionToken(userId: string, email: string): Promise<string> {
  return new SignJWT({ sub: userId, email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<{ userId: string; email: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (typeof payload.sub !== "string" || typeof payload.email !== "string") {
      return null;
    }
    return { userId: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

export function isHttpsRequest(req?: Request): boolean {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;
  if (!req) return false;
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return req.url.startsWith("https://");
}

export function attachSessionCookie(
  res: NextResponse,
  token: string,
  req?: Request
): void {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse, req?: Request): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SafeUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = await verifySessionToken(token);
    if (!payload) return null;

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, payload.userId))
      .limit(1);

    if (!user) return null;
    return sanitizeUser(user);
  } catch {
    return null;
  }
}

export async function requireApiUser(): Promise<
  { user: SafeUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      error: NextResponse.json(
        { error: "Authentication required. Please sign in." },
        { status: 401 }
      ),
    };
  }
  return { user };
}
