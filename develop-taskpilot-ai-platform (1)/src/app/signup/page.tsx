import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { AuthView } from "@/components/auth-view";

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");
  return <AuthView mode="signup" />;
}
