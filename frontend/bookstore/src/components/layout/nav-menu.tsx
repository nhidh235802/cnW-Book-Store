"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/common/icon";
import { cn } from "@/lib/utils/cn";
import { NAV_ITEMS, TRACK_ORDER_ITEM, isActive } from "./nav-items";
import { SignInLink } from "./sign-in-link";

/** Desktop nav row; also rendered without a pathname as the Suspense fallback. */
export function NavLinks({ pathname = "" }: { pathname?: string }) {
  return (
    <ul className="flex items-center gap-7 overflow-x-auto py-1">
      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <li key={item.href} className="shrink-0">
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "transition-colors hover:text-black",
                active ? "text-ui font-semibold tracking-normal text-black" : "text-meta text-ink-soft",
              )}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function NavMenu() {
  return (
    <nav aria-label="Điều hướng chính">
      <NavLinks pathname={usePathname()} />
    </nav>
  );
}

/** Hamburger button and drop-down panel for screens below `lg`. */
export function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="-ml-2 flex size-9 items-center justify-center lg:hidden"
        aria-label={open ? "Đóng menu" : "Mở menu"}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name={open ? "x" : "menu"} size={20} />
      </button>

      {open && (
        <nav
          aria-label="Điều hướng chính"
          className="absolute inset-x-0 top-full z-40 border-t border-line bg-cream px-4 py-3 shadow-md md:px-8 lg:hidden"
        >
          <ul>
            {[...NAV_ITEMS, TRACK_ORDER_ITEM].map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "block py-2.5 text-ui",
                    isActive(pathname, item.href) ? "font-semibold text-black" : "text-ink-soft",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li className="sm:hidden">
              <SignInLink
                onClick={() => setOpen(false)}
                className="mt-2 block border-t border-line pt-4 pb-2.5 text-ui font-semibold"
              />
            </li>
          </ul>
        </nav>
      )}
    </>
  );
}
