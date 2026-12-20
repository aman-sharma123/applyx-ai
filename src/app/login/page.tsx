import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth/auth-page";
import { safeInternalPath } from "@/server/auth/redirect";
import { getCurrentSession } from "@/server/auth/session";

type LoginPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await getCurrentSession();
  if (session) redirect("/dashboard");

  const params = await searchParams;
  return <AuthPage mode="login" nextPath={safeInternalPath(params.next)} />;
}
