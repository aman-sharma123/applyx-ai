"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { href: "/dashboard", label: "Overview", icon: "◫" },
  { href: "/job-intelligence", label: "Job Intelligence", icon: "✦" },
  { href: "/opportunities", label: "Opportunities", icon: "◈" },
  { href: "/applications", label: "Applications", icon: "▤" },
  { href: "/resumes", label: "Resumes", icon: "▧" },
];

export function WorkspaceNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Workspace" className="workspace-nav">
      <p className="sidebar-label">WORKSPACE</p>
      {navigation.map((item) => {
        const isActive =
          pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            aria-current={isActive ? "page" : undefined}
            className={`workspace-nav-link${isActive ? "is-active" : ""}`}
            href={item.href}
            key={item.href}
          >
            <span aria-hidden="true" className="nav-icon">
              {item.icon}
            </span>
            <span>{item.label}</span>
            {isActive && (
              <span aria-hidden="true" className="nav-active-mark" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
