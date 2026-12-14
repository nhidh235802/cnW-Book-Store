"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/common/icon";
import { logout } from "@/lib/api/auth";
import { leaveTo } from "@/lib/auth/session";
import { cn } from "@/lib/utils/cn";

const items: { href: string; label: string; icon: IconName }[] = [
  { href: "/account", label: "Tổng quan", icon: "grid" },
  { href: "/account/orders", label: "Đơn hàng", icon: "package" },
  { href: "/account/wishlist", label: "Yêu thích", icon: "heart" },
  { href: "/account/addresses", label: "Địa chỉ", icon: "map-pin" },
  { href: "/account/bank-accounts", label: "Tài khoản ngân hàng", icon: "credit-card" },
  { href: "/account/reviews", label: "Đánh giá của tôi", icon: "star" },
  { href: "/account/transactions", label: "Giao dịch", icon: "clock" },
  { href: "/account/complaints", label: "Khiếu nại", icon: "message" },
  { href: "/account/messages", label: "Tin nhắn", icon: "mail" },
  { href: "/account/settings", label: "Cài đặt", icon: "settings" },
];

const linkStyles = "flex items-center gap-3 rounded-[3px] px-3 py-2 text-sm whitespace-nowrap transition-colors";

/** On narrow screens the links scroll sideways: bring the current one into view. */
function revealInNav(link: HTMLAnchorElement | null) {
  const nav = link?.parentElement;
  if (!link || !nav) return;
  const offset = link.getBoundingClientRect().left - nav.getBoundingClientRect().left;
  nav.scrollLeft += offset - (nav.clientWidth - link.offsetWidth) / 2;
}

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
            ref={active ? revealInNav : undefined}
            aria-current={active ? "page" : undefined}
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
        Đăng xuất
      </button>
    </>
  );
}
