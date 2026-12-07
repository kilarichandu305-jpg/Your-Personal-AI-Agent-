import { getSessionUser } from "@/lib/auth";
import { LandingPage } from "@/components/landing-page";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();
  return (
    <LandingPage
      isAuthenticated={Boolean(user)}
      userName={user?.name ?? null}
    />
  );
}
