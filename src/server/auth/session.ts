import "server-only";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getAuth } from "@/server/auth/config";
import { UnauthorizedError } from "@/server/dal/errors";

export async function getCurrentSession() {
  return getAuth().api.getSession({ headers: await headers() });
}

export async function requireUserId(): Promise<string> {
  const session = await getCurrentSession();

  if (!session) {
    throw new UnauthorizedError();
  }

  return session.user.id;
}

export async function requirePageUserId(nextPath: string): Promise<string> {
  const session = await getCurrentSession();
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return session.user.id;
}
