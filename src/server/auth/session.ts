import "server-only";

import { headers } from "next/headers";
import { getAuth } from "@/server/auth/config";
import { UnauthorizedError } from "@/server/dal/errors";

export async function requireUserId(): Promise<string> {
  const session = await getAuth().api.getSession({ headers: await headers() });

  if (!session) {
    throw new UnauthorizedError();
  }

  return session.user.id;
}
