"use client";

import Link from "next/link";
import { BookCover } from "@/components/common/book-cover";
import { Icon } from "@/components/common/icon";
import { formatPrice } from "@/lib/utils/format-price";
import type { CartItem } from "@/types/order";

interface CartItemRowProps {
  item: CartItem;
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
}

export function QuantityStepper({
  value,
  onChange,
  min = 1,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
}) {
  return (
    <div className="inline-flex h-9 items-center rounded-[3px] border border-line bg-surface">
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
        className="flex h-full w-8 items-center justify-center text-muted hover:text-foreground disabled:opacity-40"
      >
        <Icon name="minus" size={12} />
      </button>
      <span className="w-8 text-center text-sm tabular-nums">{value}</span>
      <button
        type="button"
        aria-label="Increase quantity"
        onClick={() => onChange(value + 1)}
        className="flex h-full w-8 items-center justify-center text-muted hover:text-foreground"
      >
        <Icon name="plus" size={12} />
      </button>
    </div>
  );
}

export function CartItemRow({ item, onQuantityChange, onRemove }: CartItemRowProps) {
  return (
    <li className="flex gap-4 py-5">
      <Link href={`/books/${item.slug}`} className="w-20 shrink-0">
        <BookCover title={item.title} authorName={item.authorName} cover={item.cover} />
      </Link>
      <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href={`/books/${item.slug}`} className="font-serif text-lg leading-tight hover:underline">
            {item.title}
          </Link>
          <p className="mt-0.5 text-xs text-muted">{item.authorName}</p>
          <p className="mt-2 text-sm">{formatPrice(item.price)}</p>
        </div>
        <div className="flex items-center gap-4">
          <QuantityStepper value={item.quantity} onChange={onQuantityChange} />
          <span className="w-16 text-right text-sm font-semibold">
            {formatPrice(item.price * item.quantity)}
          </span>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${item.title}`}
            className="text-muted hover:text-foreground"
          >
            <Icon name="trash" size={16} />
          </button>
        </div>
      </div>
    </li>
  );
}
