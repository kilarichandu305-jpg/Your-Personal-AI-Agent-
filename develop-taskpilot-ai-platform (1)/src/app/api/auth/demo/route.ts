import { NextResponse } from "next/server";
import {
  attachSessionCookie,
  createSessionToken,
  sanitizeUser,
} from "@/lib/auth";
import { ensureDemoUserSeeded } from "@/lib/seed-demo";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const demoUser = await ensureDemoUserSeeded();
    const token = await createSessionToken(demoUser.id, demoUser.email);
    const res = NextResponse.json({ user: sanitizeUser(demoUser) });
    attachSessionCookie(res, token, req);
    return res;
  } catch (err) {
    console.error("[auth/demo] error:", err);
    return NextResponse.json(
      { error: "Unable to launch demo workspace right now." },
      { status: 500 }
    );
  }
}
