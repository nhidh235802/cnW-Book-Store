"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/common/icon";
import { logout } from "@/lib/api/auth";
import { leaveTo } from "@/lib/auth/session";
import { cn } from "@/lib/utils/cn";

const items: { href: string; label: string; icon: IconName }[] = [
  { href: "/account", label: "Overview", icon: "grid" },
  { href: "/account/orders", label: "Orders", icon: "package" },
  { href: "/account/wishlist", label: "Wishlist", icon: "heart" },
  { href: "/account/saved-articles", label: "Saved articles", icon: "bookmark" },
  { href: "/account/addresses", label: "Addresses", icon: "map-pin" },
  { href: "/account/bank-accounts", label: "Bank accounts", icon: "credit-card" },
  { href: "/account/reviews", label: "My reviews", icon: "star" },
  { href: "/account/transactions", label: "Transactions", icon: "clock" },
  { href: "/account/complaints", label: "Complaints", icon: "message" },
  { href: "/account/messages", label: "Messages", icon: "mail" },
  { href: "/account/settings", label: "Settings", icon: "settings" },
];

const linkStyles = "flex items-center gap-3 rounded-[3px] px-3 py-2 text-sm whitespace-nowrap transition-colors";

/** Links without active state; Suspense fallback while the pathname resolves. */
export function AccountNavLinks({ pathname = "" }: { pathname?: string }) {
  return (
    <>
      {items.map((item) => {
        const active = item.href === "/account" ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(linkStyles, active ? "bg-surface font-medium shadow-sm" : "text-muted hover:text-foreground")}
          >
            <Icon name={item.icon} size={15} />
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

export function AccountNav() {
  const pathname = usePathname();

  async function handleSignOut() {
    await logout();
    leaveTo("/");
  }

  return (
    <>
      <AccountNavLinks pathname={pathname} />
      <button type="button" onClick={handleSignOut} className={cn(linkStyles, "text-muted hover:text-foreground")}>
        <Icon name="log-out" size={15} />
        Sign out
      </button>
    </>
  );
}
