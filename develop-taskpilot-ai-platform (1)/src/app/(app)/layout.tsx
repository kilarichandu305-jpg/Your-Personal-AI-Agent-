import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getAiConfigStatus } from "@/lib/ai";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function ProtectedAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const aiStatus = getAiConfigStatus();

  return (
    <AppShell user={user} aiStatus={aiStatus}>
      {children}
    </AppShell>
  );
}
