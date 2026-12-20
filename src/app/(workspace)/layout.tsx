import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { getCurrentSession } from "@/server/auth/session";

export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getCurrentSession();
  if (!session) redirect("/login?next=%2Fdashboard");

  return (
    <WorkspaceShell
      user={{
        name: session.user.name,
        email: session.user.email,
      }}
    >
      {children}
    </WorkspaceShell>
  );
}
