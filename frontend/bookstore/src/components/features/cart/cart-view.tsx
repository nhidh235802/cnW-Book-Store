"use client";

import { Button, ButtonLink } from "@/components/common/button";
import { Icon } from "@/components/common/icon";
import { useCart } from "@/lib/hooks/use-cart";
import { formatPrice } from "@/lib/utils/format-price";
import { CartItemRow } from "./cart-item-row";

export function OrderSummaryRows({
  subtotal,
  shipping,
  total,
  discount = 0,
}: {
  subtotal: number;
  shipping: number;
  total: number;
  discount?: number;
}) {
  return (
    <dl className="space-y-3 text-sm">
      <div className="flex justify-between">
        <dt className="text-muted">Subtotal</dt>
        <dd>{formatPrice(subtotal)}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-muted">Shipping</dt>
        <dd>{shipping === 0 ? "Free" : formatPrice(shipping)}</dd>
      </div>
      {discount > 0 && (
        <div className="flex justify-between">
          <dt className="text-muted">Discount</dt>
          <dd>−{formatPrice(discount)}</dd>
        </div>
      )}
      <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
        <dt>Total</dt>
        <dd>{formatPrice(total)}</dd>
      </div>
    </dl>
  );
}

export function CartView() {
  const cart = useCart();

  if (cart.loading) {
    return <p className="text-sm text-muted">Loading your cart…</p>;
  }

  if (cart.items.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-sm border border-dashed border-line bg-surface px-6 py-16 text-center">
        <Icon name="bag" size={32} className="text-muted" />
        <h2 className="mt-4 font-serif text-2xl">Your cart is empty</h2>
        <p className="mt-2 max-w-sm text-sm text-muted">
          Wander the shelves — every volume is inspected by hand and wrapped in archival packaging.
        </p>
        {cart.error && <p className="mt-2 text-xs text-[#9a3a2a]">{cart.error}</p>}
        <ButtonLink href="/books" className="mt-6">
          Shop Books <Icon name="arrow-right" size={14} />
        </ButtonLink>
      </div>
    );
  }

  const selected = cart.items.filter((item) => item.selected);
  // A changed price only needs to be seen; the other warnings would make the order fail.
  const blocked = selected.some((item) => item.warning && item.warning !== "price_changed");

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
      <section aria-label="Cart items">
        <ul className="divide-y divide-line border-y border-line">
          {cart.items.map((item) => (
            <CartItemRow
              key={item.id}
              item={item}
              disabled={cart.pending}
              onQuantityChange={(quantity) => cart.updateQuantity(item.id, quantity)}
              onSelectedChange={(value) => cart.setSelected(item.id, value)}
              onRemove={() => cart.removeItem(item.id)}
            />
          ))}
        </ul>
        <button
          type="button"
          onClick={cart.clear}
          disabled={cart.pending}
          className="mt-4 text-xs text-muted underline-offset-4 hover:text-foreground hover:underline"
        >
          Clear cart
        </button>
      </section>

      <aside className="h-fit rounded-sm border border-line bg-surface p-6">
        <h2 className="font-serif text-xl">Order summary</h2>
        <dl className="mt-5 flex justify-between text-base font-semibold">
          <dt>
            Subtotal <span className="text-xs font-normal text-muted">({selected.length} of {cart.items.length} titles)</span>
          </dt>
          <dd>{formatPrice(cart.selectedSubtotal)}</dd>
        </dl>
        <p className="mt-2 text-xs text-muted">Shipping and promo codes are applied at checkout.</p>
        {cart.error && <p className="mt-3 text-xs text-[#9a3a2a]">{cart.error}</p>}
        {selected.length === 0 || blocked ? (
          <>
            <Button size="lg" className="mt-6 w-full" disabled>
              Proceed to checkout
            </Button>
            <p className="mt-2 text-center text-xs text-muted">
              {blocked ? "Please fix the books marked in red first." : "Tick at least one book to check out."}
            </p>
          </>
        ) : (
          <ButtonLink href="/checkout" size="lg" className="mt-6 w-full">
            Proceed to checkout
          </ButtonLink>
        )}
        <ButtonLink href="/books" variant="ghost" size="sm" className="mt-2 w-full">
          Continue shopping
        </ButtonLink>
      </aside>
    </div>
  );
}
