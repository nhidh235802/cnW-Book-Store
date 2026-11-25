"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { BookCover } from "@/components/common/book-cover";
import { Button, ButtonLink } from "@/components/common/button";
import { TextAreaField } from "@/components/common/input";
import { AddressLines } from "@/components/features/address/address-card";
import { OrderSummaryRows } from "@/components/features/cart/cart-view";
import {
  createPaymentIntent,
  getAvailablePaymentMethods,
  getQuote,
  getShippingMethods,
  placeOrder,
} from "@/lib/api/checkout";
import { errorMessage } from "@/lib/api/client";
import type { AvailablePaymentMethodDto, QuoteDto, ShippingMethodDto } from "@/lib/api/dto";
import { createAddress } from "@/lib/api/me";
import { useCart } from "@/lib/hooks/use-cart";
import { cn } from "@/lib/utils/cn";
import { formatPrice } from "@/lib/utils/format-price";
import type { Address, PaymentMethod } from "@/types/order";
import { AddressFields } from "./address-fields";

const NEW_ADDRESS = "new";

const PAYMENT_NAMES: Record<AvailablePaymentMethodDto["code"], string> = {
  card: "Credit / debit card",
  paypal: "PayPal",
  cod: "Cash on delivery",
  apple_pay: "Apple Pay",
  google_pay: "Google Pay",
};

interface CheckoutViewProps {
  addresses: Address[];
  savedCards: PaymentMethod[];
}

function OptionRow({
  name,
  value,
  checked,
  onChange,
  children,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-[3px] border bg-surface px-4 py-3",
        checked ? "border-foreground" : "border-line",
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        className="mt-1 accent-foreground"
      />
      <span className="flex flex-1 flex-wrap items-baseline justify-between gap-2 text-sm">{children}</span>
    </label>
  );
}

function readAddress(data: FormData) {
  const text = (key: string) => String(data.get(key) ?? "").trim();
  return {
    label: "Shipping",
    fullName: text("fullName"),
    phone: text("phone"),
    line1: text("line1"),
    ward: text("ward"),
    district: text("district"),
    city: text("city"),
    postalCode: text("postalCode"),
    country: text("country"),
    isDefault: data.get("saveAsDefault") === "on",
  };
}

export function CheckoutView({ addresses, savedCards }: CheckoutViewProps) {
  const router = useRouter();
  const cart = useCart();

  const [addressId, setAddressId] = useState(
    addresses.find((address) => address.isDefault)?.id ?? addresses[0]?.id ?? NEW_ADDRESS,
  );
  const [shippingMethods, setShippingMethods] = useState<ShippingMethodDto[]>([]);
  const [shippingMethod, setShippingMethod] = useState<string>("");
  const [paymentOptions, setPaymentOptions] = useState<AvailablePaymentMethodDto[]>([]);
  /** "card:<id>" for a saved card, otherwise a method code from /payment-methods/available. */
  const [payment, setPayment] = useState<string>(
    savedCards.length > 0 ? `card:${(savedCards.find((c) => c.isDefault) ?? savedCards[0]).id}` : "",
  );
  const [quote, setQuote] = useState<QuoteDto>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    Promise.all([getShippingMethods(), getAvailablePaymentMethods()])
      .then(([shipping, payments]) => {
        if (!active) return;
        setShippingMethods(shipping);
        setShippingMethod((current) => current || shipping[0]?.code || "");
        // Entering a new card goes straight to the payment gateway, which is not wired up yet,
        // so "card" is offered through the saved cards only.
        const others = payments.filter((option) => option.code !== "card");
        setPaymentOptions(others);
        setPayment((current) => current || others[0]?.code || "");
      })
      .catch((err) => active && setError(errorMessage(err)));
    return () => {
      active = false;
    };
  }, []);

  // Totals are always computed by the server (POST /checkout/quote) for a saved address.
  const itemCount = cart.items.length;
  useEffect(() => {
    if (addressId === NEW_ADDRESS || !shippingMethod || itemCount === 0) return;
    let active = true;
    getQuote({ addressId, shippingMethod, promoCode: cart.promo?.code ?? null })
      .then((result) => active && setQuote(result))
      .catch(() => active && setQuote(undefined));
    return () => {
      active = false;
    };
  }, [addressId, shippingMethod, itemCount, cart.promo?.code]);

  // A quote belongs to the saved address it was computed for.
  const activeQuote = addressId === NEW_ADDRESS ? undefined : quote;

  if (cart.loading) {
    return <p className="text-sm text-muted">Loading your cart…</p>;
  }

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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!shippingMethod || !payment) {
      setError("Please choose a shipping method and a payment method.");
      return;
    }
    const data = new FormData(event.currentTarget);
    setSubmitting(true);
    setError(undefined);
    try {
      const orderAddressId =
        addressId === NEW_ADDRESS ? (await createAddress(readAddress(data))).id : addressId;

      const savedCardId = payment.startsWith("card:") ? payment.slice(5) : undefined;
      const method = savedCardId ? "card" : payment;
      const total = activeQuote?.total ?? cart.summary.total;

      let paymentIntentId: string | undefined;
      let approvalUrl: string | null = null;
      if (method !== "cod") {
        const intent = await createPaymentIntent({
          method,
          amount: total,
          currency: activeQuote?.currency ?? "USD",
          returnUrl: `${window.location.origin}/account/orders`,
        });
        paymentIntentId = intent.paymentIntentId;
        approvalUrl = intent.approvalUrl;
      }

      const order = await placeOrder({
        addressId: orderAddressId,
        billingAddressId: null,
        shippingMethod,
        paymentMethodId: savedCardId,
        paymentMethod: savedCardId ? undefined : method,
        paymentIntentId,
        promoCode: cart.promo?.code ?? null,
        note: String(data.get("note") ?? "").trim() || undefined,
      });

      // The server empties the cart once the order is placed.
      cart.reload();
      if (approvalUrl) window.location.assign(approvalUrl);
      else router.push(`/checkout/confirmation/${encodeURIComponent(order.orderNumber)}`);
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  }

  const totals = activeQuote ?? cart.summary;

  return (
    <form onSubmit={handleSubmit} className="grid gap-10 lg:grid-cols-[1fr_360px]">
      <div className="space-y-10">
        <fieldset>
          <legend className="mb-4 font-serif text-xl">Shipping address</legend>
          <div className="space-y-2">
            {addresses.map((address) => (
              <OptionRow
                key={address.id}
                name="addressId"
                value={address.id}
                checked={addressId === address.id}
                onChange={() => setAddressId(address.id)}
              >
                <span className="flex-1">
                  <span className="mb-1 block text-xs font-semibold tracking-wide uppercase">{address.label}</span>
                  <AddressLines address={address} />
                </span>
              </OptionRow>
            ))}
            {addresses.length > 0 && (
              <OptionRow
                name="addressId"
                value={NEW_ADDRESS}
                checked={addressId === NEW_ADDRESS}
                onChange={() => setAddressId(NEW_ADDRESS)}
              >
                <span>Ship to a new address</span>
              </OptionRow>
            )}
          </div>
          {addressId === NEW_ADDRESS && (
            <div className="mt-4">
              <AddressFields />
            </div>
          )}
        </fieldset>

        <fieldset>
          <legend className="mb-4 font-serif text-xl">Shipping method</legend>
          <div className="space-y-2">
            {shippingMethods.length === 0 && <p className="text-sm text-muted">Loading shipping options…</p>}
            {shippingMethods.map((option) => (
              <OptionRow
                key={option.code}
                name="shippingMethod"
                value={option.code}
                checked={shippingMethod === option.code}
                onChange={() => setShippingMethod(option.code)}
              >
                <span>
                  {option.name} <span className="text-xs text-muted">· {option.eta}</span>
                </span>
                <span className="text-xs text-muted">
                  {option.price === 0 ? "Free" : formatPrice(option.price)}
                  {option.freeOver ? ` · free over ${formatPrice(option.freeOver)}` : ""}
                </span>
              </OptionRow>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-4 font-serif text-xl">Payment</legend>
          <div className="space-y-2">
            {savedCards.map((card) => (
              <OptionRow
                key={card.id}
                name="payment"
                value={`card:${card.id}`}
                checked={payment === `card:${card.id}`}
                onChange={() => setPayment(`card:${card.id}`)}
              >
                <span className="capitalize">
                  {card.brand} •••• {card.last4}
                </span>
                <span className="text-xs text-muted">Exp {card.expiry}</span>
              </OptionRow>
            ))}
            {paymentOptions.map((option) => (
              <OptionRow
                key={option.code}
                name="payment"
                value={option.code}
                checked={payment === option.code}
                onChange={() => setPayment(option.code)}
              >
                <span>{option.name ?? PAYMENT_NAMES[option.code]}</span>
              </OptionRow>
            ))}
          </div>
        </fieldset>

        <TextAreaField label="Order note (optional)" name="note" className="max-w-xl" />
      </div>

      <aside className="h-fit rounded-sm border border-line bg-surface p-6">
        <h2 className="font-serif text-xl">Your order</h2>
        <ul className="mt-5 space-y-4">
          {cart.items.map((item) => (
            <li key={item.id} className="flex items-center gap-3">
              <div className="w-12 shrink-0">
                <BookCover title={item.title} authorName={item.authorName} cover={item.cover} image={item.coverUrl} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-serif text-sm">{item.title}</p>
                <p className="text-xs text-muted">Qty {item.quantity}</p>
              </div>
              <span className="text-sm">{formatPrice(item.lineSubtotal)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6 border-t border-line pt-5">
          <OrderSummaryRows
            subtotal={totals.subtotal}
            shipping={totals.shipping}
            discount={totals.discount}
            tax={totals.tax}
            total={totals.total}
          />
          {!activeQuote && (
            <p className="mt-2 text-[11px] text-muted">Shipping and tax are confirmed when the order is placed.</p>
          )}
        </div>
        {error && <p className="mt-4 text-xs text-[#9a3a2a]">{error}</p>}
        <Button type="submit" size="lg" className="mt-6 w-full" disabled={submitting || cart.pending}>
          {submitting ? "Placing order…" : "Place order"}
        </Button>
      </aside>
    </form>
  );
}
