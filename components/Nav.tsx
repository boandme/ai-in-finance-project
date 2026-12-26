"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS: [string, string, string][] = [["/estimate", "Estimate", "Estimate"], ["/evaluation", "How well it works", "Accuracy"], ["/about", "Method and data", "Method"]];

export function Nav() {
  const path = usePathname();
  return (
    <ul className="flex flex-wrap items-center text-[15px] sm:text-base">
      {LINKS.map(([h, l, s]) => (
        <li key={h}>
          <Link className="navlink block whitespace-nowrap" href={h} aria-current={path === h || path === `${h}/` ? "page" : undefined}>
            <span className="hidden sm:inline">{l}</span><span className="sm:hidden">{s}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
