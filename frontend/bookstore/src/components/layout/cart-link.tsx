"use client";

import Image from "next/image";
import Link from "next/link";
import bagIcon from "@/assets/icons/bag.svg";
import { useCart } from "@/lib/hooks/use-cart";

export function CartLink() {
  const { count } = useCart();

  return (
    <Link href="/cart" aria-label={`Giỏ hàng, ${count} sản phẩm`} className="relative flex items-center">
      <Image src={bagIcon} alt="" className="h-auto w-auto" />
      <span className="absolute -top-1.5 -right-2 flex size-4 items-center justify-center rounded-full bg-orange-500 text-[10px] leading-2.5 font-bold text-white">
        {count > 99 ? "99" : count}
      </span>
    </Link>
  );
}
