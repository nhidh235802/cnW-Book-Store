"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { BookCover } from "@/components/common/book-cover";
import { Button, ButtonLink } from "@/components/common/button";
import { OrderSummaryRows } from "@/components/features/cart/cart-view";
import { useCart } from "@/lib/hooks/use-cart";
import { cn } from "@/lib/utils/cn";
import { formatPrice } from "@/lib/utils/format-price";
import type { Address } from "@/types/order";
import { ContactForm } from "./contact-form";

const paymentOptions = [
  { id: "card", label: "Credit / debit card", note: "Visa, Mastercard, Amex" },
  { id: "cod", label: "Cash on delivery", note: "Pay when your parcel arrives" },
  { id: "bank", label: "Bank transfer", note: "Details sent by email" },
];

export function CheckoutView({ defaultAddress }: { defaultAddress?: Address }) {
  const router = useRouter();
  const cart = useCart();
  const [payment, setPayment] = useState("card");

  if (cart.items.length === 0) {
    return (
      <div className="rounded-sm border border-dashed border-line bg-surface px-6 py-14 text-center">
        <p className="font-serif text-xl">Nothing to check out yet</p>
        <ButtonLink href="/books" size="sm" className="mt-5">
          Browse the catalogue
        </ButtonLink>
      </div>
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // TODO: POST the order to the backend; it should return the order number.
    const orderNumber = `BK-${Date.now().toString().slice(-5)}`;
    cart.clear();
    router.push(`/checkout/confirmation/${orderNumber}`);
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-10 lg:grid-cols-[1fr_360px]">
      <div className="space-y-10">
        <ContactForm defaultAddress={defaultAddress} />

        <fieldset>
          <legend className="mb-4 font-serif text-xl">Payment</legend>
          <div className="space-y-2">
            {paymentOptions.map((option) => (
              <label
                key={option.id}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-[3px] border bg-surface px-4 py-3",
                  payment === option.id ? "border-foreground" : "border-line",
                )}
              >
                <input
                  type="radio"
                  name="payment"
                  value={option.id}
                  checked={payment === option.id}
                  onChange={() => setPayment(option.id)}
                  className="accent-foreground"
                />
                <span className="flex-1 text-sm">{option.label}</span>
                <span className="text-xs text-muted">{option.note}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <aside className="h-fit rounded-sm border border-line bg-surface p-6">
        <h2 className="font-serif text-xl">Your order</h2>
        <ul className="mt-5 space-y-4">
          {cart.items.map((item) => (
            <li key={item.bookId} className="flex items-center gap-3">
              <div className="w-12 shrink-0">
                <BookCover title={item.title} authorName={item.authorName} cover={item.cover} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-serif text-sm">{item.title}</p>
                <p className="text-xs text-muted">Qty {item.quantity}</p>
              </div>
              <span className="text-sm">{formatPrice(item.price * item.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6 border-t border-line pt-5">
          <OrderSummaryRows subtotal={cart.subtotal} shipping={cart.shipping} total={cart.total} />
        </div>
        <Button type="submit" size="lg" className="mt-6 w-full">
          Place order
        </Button>
      </aside>
    </form>
  );
}
