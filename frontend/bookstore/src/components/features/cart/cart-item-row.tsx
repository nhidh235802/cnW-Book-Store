"use client";

import Link from "next/link";
import { BookCover } from "@/components/common/book-cover";
import { Icon } from "@/components/common/icon";
import { formatPrice } from "@/lib/utils/format-price";
import type { CartItem, CartWarning } from "@/types/order";

export const CART_WARNINGS: Record<CartWarning, string> = {
  price_changed: "Giá sách đã thay đổi kể từ khi bạn thêm vào giỏ.",
  out_of_stock: "Sách đã hết hàng. Bỏ chọn hoặc xóa sách này để tiếp tục thanh toán.",
  insufficient_stock: "Số lượng còn lại không đủ. Hãy giảm số lượng để tiếp tục thanh toán.",
  unavailable: "Sách không còn được bán. Bỏ chọn hoặc xóa sách này để tiếp tục thanh toán.",
};

interface CartItemRowProps {
  item: CartItem;
  onQuantityChange: (quantity: number) => void;
  onSelectedChange: (selected: boolean) => void;
  onRemove: () => void;
  disabled?: boolean;
}

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  disabled = false,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  disabled?: boolean;
}) {
  return (
    <div className="inline-flex h-9 items-center rounded-[3px] border border-line bg-surface">
      <button
        type="button"
        aria-label="Giảm số lượng"
        disabled={disabled || value <= min}
        onClick={() => onChange(value - 1)}
        className="flex h-full w-8 items-center justify-center text-muted hover:text-foreground disabled:opacity-40"
      >
        <Icon name="minus" size={12} />
      </button>
      <span className="w-8 text-center text-sm tabular-nums">{value}</span>
      <button
        type="button"
        aria-label="Tăng số lượng"
        disabled={disabled}
        onClick={() => onChange(value + 1)}
        className="flex h-full w-8 items-center justify-center text-muted hover:text-foreground disabled:opacity-40"
      >
        <Icon name="plus" size={12} />
      </button>
    </div>
  );
}

export function CartItemRow({ item, onQuantityChange, onSelectedChange, onRemove, disabled }: CartItemRowProps) {
  return (
    <li className="flex gap-4 py-5">
      <input
        type="checkbox"
        checked={item.selected}
        disabled={disabled}
        onChange={(event) => onSelectedChange(event.target.checked)}
        aria-label={`Chọn ${item.title} để thanh toán`}
        className="mt-1 size-4 shrink-0 accent-foreground"
      />
      <Link href={`/books/${item.slug}`} className="w-20 shrink-0">
        <BookCover title={item.title} authorName="" cover={item.cover} image={item.coverUrl} />
      </Link>
      <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href={`/books/${item.slug}`} className="font-serif text-lg leading-tight hover:underline">
            {item.title}
          </Link>
          <p className="mt-2 text-sm">{formatPrice(item.price)}</p>
          {item.warning && <p className="mt-1 text-xs text-[#9a3a2a]">{CART_WARNINGS[item.warning]}</p>}
        </div>
        <div className="flex items-center gap-4">
          <QuantityStepper value={item.quantity} onChange={onQuantityChange} disabled={disabled} />
          <span className="w-24 text-right text-sm font-semibold">
            {formatPrice(item.lineSubtotal)}
          </span>
          <button
            type="button"
            onClick={onRemove}
            disabled={disabled}
            aria-label={`Xóa ${item.title}`}
            className="text-muted hover:text-foreground"
          >
            <Icon name="trash" size={16} />
          </button>
        </div>
      </div>
    </li>
  );
}
