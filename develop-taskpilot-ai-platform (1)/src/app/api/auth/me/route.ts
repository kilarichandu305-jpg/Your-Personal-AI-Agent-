import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getAiConfigStatus } from "@/lib/ai";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null, aiStatus: getAiConfigStatus() }, { status: 401 });
  }
  return NextResponse.json({ user, aiStatus: getAiConfigStatus() });
}
