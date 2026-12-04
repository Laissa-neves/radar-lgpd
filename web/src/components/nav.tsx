"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Início" },
  { href: "/varredura", label: "Varredura" },
  { href: "/anonimizacao", label: "Anonimização" },
  { href: "/pedidos", label: "Pedidos" },
  { href: "/auditoria", label: "Auditoria" },
  { href: "/titular", label: "Portal do titular" },
];

export function Nav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Principal">
      <ul className="-mx-2 flex flex-wrap gap-1 text-sm sm:mx-0">
        {LINKS.map(({ href, label }) => {
          const current = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={`block rounded-md px-2.5 py-1.5 font-medium sm:px-3 sm:py-2 transition-colors ${
                  current ? "bg-accent-soft text-accent-strong" : "text-stone-600 hover:bg-stone-100 hover:text-ink"
                }`}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
