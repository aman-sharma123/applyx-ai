import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth/auth-page";
import { safeInternalPath } from "@/server/auth/redirect";
import { getCurrentSession } from "@/server/auth/session";

type SignUpPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

export default async function SignUpPage({ searchParams }: SignUpPageProps) {
  const session = await getCurrentSession();
  if (session) redirect("/dashboard");

  const params = await searchParams;
  return <AuthPage mode="sign-up" nextPath={safeInternalPath(params.next)} />;
}
