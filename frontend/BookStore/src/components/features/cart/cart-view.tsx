"use client";

import { ButtonLink } from "@/components/common/button";
import { Icon } from "@/components/common/icon";
import { FREE_SHIPPING_THRESHOLD, useCart } from "@/lib/hooks/use-cart";
import { formatPrice } from "@/lib/utils/format-price";
import { CartItemRow } from "./cart-item-row";

export function OrderSummaryRows({
  subtotal,
  shipping,
  total,
}: {
  subtotal: number;
  shipping: number;
  total: number;
}) {
  return (
    <dl className="space-y-3 text-sm">
      <div className="flex justify-between">
        <dt className="text-muted">Subtotal</dt>
        <dd>{formatPrice(subtotal)}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-muted">Archival shipping</dt>
        <dd>{shipping === 0 ? "Free" : formatPrice(shipping)}</dd>
      </div>
      <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
        <dt>Total</dt>
        <dd>{formatPrice(total)}</dd>
      </div>
    </dl>
  );
}

export function CartView() {
  const cart = useCart();

  if (cart.items.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-sm border border-dashed border-line bg-surface px-6 py-16 text-center">
        <Icon name="bag" size={32} className="text-muted" />
        <h2 className="mt-4 font-serif text-2xl">Your cart is empty</h2>
        <p className="mt-2 max-w-sm text-sm text-muted">
          Wander the shelves — every volume is inspected by hand and wrapped in archival packaging.
        </p>
        <ButtonLink href="/books" className="mt-6">
          Shop Books <Icon name="arrow-right" size={14} />
        </ButtonLink>
      </div>
    );
  }

  const remaining = FREE_SHIPPING_THRESHOLD - cart.subtotal;

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
      <section aria-label="Cart items">
        <ul className="divide-y divide-line border-y border-line">
          {cart.items.map((item) => (
            <CartItemRow
              key={item.bookId}
              item={item}
              onQuantityChange={(quantity) => cart.updateQuantity(item.bookId, quantity)}
              onRemove={() => cart.removeItem(item.bookId)}
            />
          ))}
        </ul>
        <button
          type="button"
          onClick={cart.clear}
          className="mt-4 text-xs text-muted underline-offset-4 hover:text-foreground hover:underline"
        >
          Clear cart
        </button>
      </section>

      <aside className="h-fit rounded-sm border border-line bg-surface p-6">
        <h2 className="font-serif text-xl">Order summary</h2>
        {remaining > 0 && (
          <p className="mt-3 rounded-[3px] bg-cream px-3 py-2 text-xs text-muted">
            Add {formatPrice(remaining)} more for complimentary shipping.
          </p>
        )}
        <div className="mt-5">
          <OrderSummaryRows subtotal={cart.subtotal} shipping={cart.shipping} total={cart.total} />
        </div>
        <ButtonLink href="/checkout" size="lg" className="mt-6 w-full">
          Proceed to checkout
        </ButtonLink>
        <ButtonLink href="/books" variant="ghost" size="sm" className="mt-2 w-full">
          Continue shopping
        </ButtonLink>
      </aside>
    </div>
  );
}
