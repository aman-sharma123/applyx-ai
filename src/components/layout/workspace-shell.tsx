import Link from "next/link";
import type { ReactNode } from "react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { WorkspaceNav } from "@/components/layout/workspace-nav";

type WorkspaceShellProps = {
  children: ReactNode;
  user: {
    name: string;
    email: string;
  };
};

export function WorkspaceShell({ children, user }: WorkspaceShellProps) {
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar">
        <Link
          aria-label="ApplyX AI home"
          className="brand workspace-brand"
          href="/"
        >
          <span aria-hidden="true" className="brand-mark">
            <i />
            <i />
            <i />
          </span>
          <span className="brand-word">
            applyx<span>ai</span>
          </span>
        </Link>
        <WorkspaceNav />
        <div className="sidebar-footnote">
          <span aria-hidden="true">✳</span>
          <p>Your next step, grounded in your experience.</p>
        </div>
      </aside>

      <div className="workspace-main">
        <header className="workspace-topbar">
          <div className="workspace-location">
            <span className="status-dot" />
            <span>Personal workspace</span>
          </div>
          <div className="workspace-account">
            <span aria-hidden="true" className="user-avatar">
              {initials || "A"}
            </span>
            <span className="workspace-account-copy">
              <strong>{user.name || "Your account"}</strong>
              <span>{user.email}</span>
            </span>
            <SignOutButton />
          </div>
        </header>
        <main className="workspace-content">{children}</main>
      </div>
    </div>
  );
}
