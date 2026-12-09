import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import heartIcon from "@/assets/icons/heart.svg";
import searchIcon from "@/assets/icons/search.svg";
import userIcon from "@/assets/icons/user.svg";
import { cn } from "@/lib/utils/cn";
import { CartLink } from "./cart-link";
import { TRACK_ORDER_ITEM } from "./nav-items";
import { MobileNav, NavLinks, NavMenu } from "./nav-menu";
import { SearchBox } from "./search-box";
import { SignInLink } from "./sign-in-link";

export function Logo({ size = "lg" }: { size?: "md" | "lg" }) {
  return (
    <Link
      href="/"
      className={cn(
        "shrink-0 font-serif text-black",
        size === "lg"
          ? "text-[22px] leading-8 font-medium tracking-[-0.55px] sm:text-logo"
          : "text-title font-semibold tracking-[-0.55px]",
      )}
    >
      BOOKSTORE
    </Link>
  );
}

export function Header() {
  return (
    <header className="sticky top-0 z-30 bg-background/95 shadow-header backdrop-blur-[6px]">
      <div className="bg-primary">
        <div className="container-page flex h-8 items-center justify-center sm:justify-start">
          <p className="text-label font-medium tracking-[0.55px] text-white/90 uppercase">
            Thành viên có thể trả tiền khi nhận hàng · Mọi khách hàng đều có thể chuyển khoản
          </p>
        </div>
      </div>

      <div className="container-page relative flex h-16 items-center gap-3 lg:h-20 lg:gap-20">
        <Suspense fallback={<span className="size-9 lg:hidden" />}>
          <MobileNav />
        </Suspense>
        <Logo />
        <SearchBox className="hidden max-w-xl flex-1 md:block lg:mx-7" />
        <div className="ml-auto flex items-center gap-5 lg:gap-7">
          <Link href="/search" aria-label="Tìm kiếm" className="md:hidden">
            <Image src={searchIcon} alt="" className="h-auto w-auto" />
          </Link>
          <Link href="/account/wishlist" aria-label="Sách yêu thích">
            <Image src={heartIcon} alt="" className="h-auto w-auto" />
          </Link>
          <CartLink />
          <SignInLink className="hidden text-ui font-semibold text-foreground hover:underline sm:block" />
          <Link
            href="/account"
            aria-label="Tài khoản"
            className="flex size-8 items-center justify-center rounded-pill bg-primary transition-opacity hover:bg-primary-hover"
          >
            <Image src={userIcon} alt="" className="h-auto w-auto" />
          </Link>
        </div>
      </div>

      <div className="hidden bg-cream lg:block">
        <div className="container-page flex h-11 items-center justify-between gap-7">
          <Suspense fallback={<NavLinks />}>
            <NavMenu />
          </Suspense>
          <Link
            href={TRACK_ORDER_ITEM.href}
            className="shrink-0 text-meta text-ink-soft transition-colors hover:text-black"
          >
            {TRACK_ORDER_ITEM.label}
          </Link>
        </div>
      </div>
    </header>
  );
}
