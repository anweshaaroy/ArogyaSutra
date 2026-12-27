"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/patient", label: "Patient" },
  { href: "/doctor", label: "Doctor" },
  { href: "/admin", label: "Admin" },
] as const;

export function NavbarLinks() {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-2 sm:gap-3 text-sm font-medium">
      {NAV_ITEMS.map((item) => {
        const isActive =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`px-3 py-1.5 rounded-lg transition-colors ${
              isActive
                ? "bg-cyan-950/60 text-cyan-400 border border-cyan-800/60"
                : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/70"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
