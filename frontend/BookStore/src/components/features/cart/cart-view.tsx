"use client";

import { useState, type FormEvent } from "react";
import { Button, ButtonLink } from "@/components/common/button";
import { Icon } from "@/components/common/icon";
import { inputStyles } from "@/components/common/input";
import { useCart } from "@/lib/hooks/use-cart";
import { formatPrice } from "@/lib/utils/format-price";
import { CartItemRow } from "./cart-item-row";

export function OrderSummaryRows({
  subtotal,
  shipping,
  total,
  discount = 0,
  tax = 0,
}: {
  subtotal: number;
  shipping: number;
  total: number;
  discount?: number;
  tax?: number;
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
      {discount > 0 && (
        <div className="flex justify-between">
          <dt className="text-muted">Discount</dt>
          <dd>−{formatPrice(discount)}</dd>
        </div>
      )}
      {tax > 0 && (
        <div className="flex justify-between">
          <dt className="text-muted">Tax</dt>
          <dd>{formatPrice(tax)}</dd>
        </div>
      )}
      <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
        <dt>Total</dt>
        <dd>{formatPrice(total)}</dd>
      </div>
    </dl>
  );
}

function PromoCode() {
  const cart = useCart();
  const [code, setCode] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.trim() && (await cart.applyPromo(code.trim()))) setCode("");
  }

  if (cart.promo) {
    return (
      <p className="mt-5 flex items-center justify-between text-xs">
        <span>
          Code <span className="font-semibold">{cart.promo.code}</span> applied
        </span>
        <button type="button" onClick={cart.removePromo} className="text-muted underline-offset-4 hover:underline">
          Remove
        </button>
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 flex gap-2">
      <input
        name="promo"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        placeholder="Promo code"
        aria-label="Promo code"
        className={inputStyles}
      />
      <Button type="submit" variant="outline" size="sm" className="h-11" disabled={cart.pending || !code.trim()}>
        Apply
      </Button>
    </form>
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

  const { summary } = cart;
  const remaining = summary.qualifiesFreeShipping ? 0 : summary.freeShippingThreshold - summary.subtotal;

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
        {remaining > 0 && (
          <p className="mt-3 rounded-[3px] bg-cream px-3 py-2 text-xs text-muted">
            Add {formatPrice(remaining)} more for complimentary shipping.
          </p>
        )}
        <PromoCode />
        <div className="mt-5">
          <OrderSummaryRows
            subtotal={summary.subtotal}
            shipping={summary.shipping}
            discount={summary.discount}
            tax={summary.tax}
            total={summary.total}
          />
        </div>
        {cart.error && <p className="mt-3 text-xs text-[#9a3a2a]">{cart.error}</p>}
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
