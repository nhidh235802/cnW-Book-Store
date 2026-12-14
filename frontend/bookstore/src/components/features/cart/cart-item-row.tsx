"use client";

import Link from "next/link";
import { useRef, useState } from "react";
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

interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
}

export function QuantityStepper(props: QuantityStepperProps) {
  const key = `${props.value}:${props.min ?? 1}:${props.max ?? ""}`;
  return <QuantityStepperInput key={key} {...props} />;
}

function QuantityStepperInput({
  value,
  onChange,
  min = 1,
  max = Number.MAX_SAFE_INTEGER,
  disabled = false,
}: QuantityStepperProps) {
  const maximum = Math.max(min, max);
  const [draft, setDraft] = useState(String(value));
  const lastRequested = useRef(value);

  function commit(next: number) {
    const quantity = Math.min(maximum, Math.max(min, next));
    setDraft(String(quantity));
    if (quantity !== lastRequested.current) {
      lastRequested.current = quantity;
      onChange(quantity);
    }
  }

  function handleChange(input: string) {
    lastRequested.current = value;
    const digits = input.replace(/\D/g, "");
    if (!digits) {
      setDraft("");
      return;
    }

    setDraft(String(Math.min(Number(digits), maximum)));
  }

  function handleBlur() {
    commit(Number(draft) || min);
  }

  const draftQuantity = Math.min(maximum, Math.max(min, Number(draft) || min));

  return (
    <div className="inline-flex h-9 items-center rounded-[3px] border border-line bg-surface">
      <button
        type="button"
        aria-label="Giảm số lượng"
        disabled={disabled || draftQuantity <= min}
        onClick={() => commit(draftQuantity - 1)}
        className="flex h-full w-8 items-center justify-center text-muted hover:text-foreground disabled:opacity-40"
      >
        <Icon name="minus" size={12} />
      </button>
      <input
        type="text"
        inputMode="numeric"
        aria-label="Số lượng"
        value={draft}
        disabled={disabled}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={handleBlur}
        className="h-full w-8 bg-transparent text-center text-sm tabular-nums focus:outline-none disabled:opacity-40"
      />
      <button
        type="button"
        aria-label="Tăng số lượng"
        disabled={disabled || draftQuantity >= maximum}
        onClick={() => commit(draftQuantity + 1)}
        className="flex h-full w-8 items-center justify-center text-muted hover:text-foreground disabled:opacity-40"
      >
        <Icon name="plus" size={12} />
      </button>
    </div>
  );
}

export function CartItemRow({ item, onQuantityChange, onSelectedChange, onRemove, disabled }: CartItemRowProps) {
  const discountPercent =
    item.originalPrice && item.originalPrice > item.price
      ? Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)
      : 0;

  return (
    <li className="flex gap-4 px-4 py-5">
      <input
        type="checkbox"
        checked={item.selected}
        disabled={disabled}
        onChange={(event) => onSelectedChange(event.target.checked)}
        aria-label={`Chọn ${item.title} để thanh toán`}
        className="mt-1 size-4 shrink-0 accent-[#C85A28]"
      />
      <Link href={`/books/${item.slug}`} className="w-20 shrink-0">
        <BookCover title={item.title} authorName="" cover={item.cover} image={item.coverUrl} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 break-words">
          <Link href={`/books/${item.slug}`} className="font-serif text-lg leading-tight hover:underline">
            {item.title}
          </Link>
          <div className="mt-2 flex flex-wrap items-baseline gap-2">
            <span className="text-sm font-semibold text-foreground">{formatPrice(item.price)}</span>
            {item.originalPrice !== undefined && item.originalPrice > item.price && (
              <span className="text-xs text-muted line-through">{formatPrice(item.originalPrice)}</span>
            )}
            {discountPercent > 0 && (
              <span className="rounded bg-[#C85A28] px-1.5 py-0.5 text-xs font-semibold text-white">
                -{discountPercent}%
              </span>
            )}
          </div>
          {item.warning && <p className="mt-1 text-xs text-[#9a3a2a]">{CART_WARNINGS[item.warning]}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:shrink-0 sm:flex-nowrap">
          <QuantityStepper value={item.quantity} onChange={onQuantityChange} disabled={disabled} />
          <span className="text-right text-sm font-semibold sm:w-24">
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
