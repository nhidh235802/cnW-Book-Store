"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { BookCover } from "@/components/common/book-cover";
import { Button, ButtonLink } from "@/components/common/button";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Field, TextAreaField, inputStyles } from "@/components/common/input";
import { AddressLines } from "@/components/features/address/address-card";
import { AddressFields, phoneProblem, readAddress } from "@/components/features/address/address-fields";
import { OrderSummaryRows } from "@/components/features/cart/cart-view";
import { getAvailablePaymentMethods, getQuote, placeOrder, type PlaceOrderInput } from "@/lib/api/checkout";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { AvailablePaymentMethodDto, PaymentMethodCode, QuoteDto } from "@/lib/api/dto";
import { createAddress } from "@/lib/api/me";
import { useCart } from "@/lib/hooks/use-cart";
import { cn } from "@/lib/utils/cn";
import { formatPrice } from "@/lib/utils/format-price";
import { newUuid } from "@/lib/utils/uuid";
import type { Address } from "@/types/order";

const NEW_ADDRESS = "new";

const PAYMENT_NAMES: Record<PaymentMethodCode, string> = {
  cod: "Thanh toán khi nhận hàng",
  banking: "Chuyển khoản (mã QR)",
};

interface CheckoutViewProps {
  /** Guests give their contact details, can only pay by bank transfer and cannot use promo codes. */
  guest: boolean;
  addresses: Address[];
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
      <span className="flex-1 text-sm">{children}</span>
    </label>
  );
}

function PromoCode({
  applied,
  error,
  onChange,
}: {
  applied: string | undefined;
  error: string | undefined;
  onChange: (code: string | undefined) => void;
}) {
  const [code, setCode] = useState("");

  if (applied && !error) {
    return (
      <p className="mt-5 flex items-center justify-between text-xs">
        <span>
          Mã giảm giá <span className="font-semibold">{applied}</span>
        </span>
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className="text-muted underline-offset-4 hover:underline"
        >
          Gỡ bỏ
        </button>
      </p>
    );
  }

  // Not a <form>: it sits inside the checkout form.
  return (
    <div className="mt-5">
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(event) => setCode(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            if (code.trim()) onChange(code.trim().toUpperCase());
          }}
          placeholder="Mã giảm giá"
          aria-label="Mã giảm giá"
          maxLength={30}
          className={inputStyles}
        />
        <Button
          variant="outline"
          size="sm"
          className="h-11"
          disabled={!code.trim()}
          onClick={() => onChange(code.trim().toUpperCase())}
        >
          Áp dụng
        </Button>
      </div>
      {error && (
        <p className="mt-2 flex justify-between gap-3 text-xs text-[#9a3a2a]">
          <span>
            {applied}: {error}
          </span>
          <button type="button" onClick={() => onChange(undefined)} className="underline underline-offset-4">
            Gỡ bỏ
          </button>
        </p>
      )}
    </div>
  );
}

export function CheckoutView({ guest, addresses: savedAddresses }: CheckoutViewProps) {
  const router = useRouter();
  const cart = useCart();

  const [addresses, setAddresses] = useState(savedAddresses);
  const [addressId, setAddressId] = useState(
    savedAddresses.find((address) => address.isDefault)?.id ?? savedAddresses[0]?.id ?? NEW_ADDRESS,
  );
  const [methods, setMethods] = useState<AvailablePaymentMethodDto[]>([]);
  const [method, setMethod] = useState<PaymentMethodCode>();
  const [coupon, setCoupon] = useState<string>();
  /** Bumped to ask for a fresh quote after the server reported a changed price. */
  const [quoteRound, setQuoteRound] = useState(0);
  const [quote, setQuote] = useState<{ key: string; value?: QuoteDto; error?: unknown }>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();
  /** The submitted form, while the customer is asked to confirm. */
  const [confirming, setConfirming] = useState<FormData>();
  const attempt = useRef<{ payload: string; key: string }>(undefined);

  useEffect(() => {
    let active = true;
    getAvailablePaymentMethods()
      .then((options) => {
        if (!active) return;
        setMethods(options);
        setMethod((current) => current ?? options[0]?.code);
      })
      .catch((err) => active && setError(errorMessage(err)));
    return () => {
      active = false;
    };
  }, []);

  const lines = cart.items.filter((item) => item.selected);
  const cartKey = lines.map((item) => `${item.id}:${item.quantity}:${item.price}`).join();

  // Totals always come from the server, for exactly this cart, payment method and code.
  const quoteKey = [cartKey, method, coupon, quoteRound].join("|");
  useEffect(() => {
    if (!method || !cartKey) return;
    let active = true;
    getQuote(method, coupon)
      .then((value) => active && setQuote({ key: quoteKey, value }))
      .catch((reason) => active && setQuote({ key: quoteKey, error: reason }));
    return () => {
      active = false;
    };
  }, [method, coupon, cartKey, quoteKey]);

  const currentQuote = quote?.key === quoteKey ? quote : undefined;
  const totals = currentQuote?.value;
  const quoteError = currentQuote?.error ? errorMessage(currentQuote.error) : undefined;
  // With a code applied, a validation error is about the code; stock conflicts are about the cart.
  const couponRejected =
    coupon !== undefined && currentQuote?.error instanceof ApiError && currentQuote.error.status === 422;

  if (cart.loading) {
    return <p className="text-sm text-muted">Đang tải giỏ hàng…</p>;
  }

  if (lines.length === 0 && !submitting) {
    return (
      <div className="rounded-sm border border-dashed border-line bg-surface px-6 py-14 text-center">
        <p className="font-serif text-xl">Chưa có sản phẩm để thanh toán</p>
        {cart.items.length > 0 && <p className="mt-2 text-sm text-muted">Trước tiên, hãy chọn những cuốn sách bạn muốn mua trong giỏ hàng.</p>}
        {cart.error && <p className="mt-2 text-xs text-[#9a3a2a]">{cart.error}</p>}
        <ButtonLink href={cart.items.length > 0 ? "/cart" : "/books"} size="sm" className="mt-5">
          {cart.items.length > 0 ? "Quay lại giỏ hàng" : "Khám phá cửa hàng"}
        </ButtonLink>
      </div>
    );
  }

  /** Delivery part of the order; saves a new address first. */
  async function readDelivery(data: FormData): Promise<Partial<PlaceOrderInput>> {
    if (!guest && addressId !== NEW_ADDRESS) return { addressId };

    const address = readAddress(data);
    const problem = phoneProblem(address.phone);
    if (problem) throw new Error(problem);

    if (guest) {
      return {
        contact: { email: String(data.get("email") ?? "").trim(), phone: address.phone },
        shippingAddress: { recipientName: address.recipientName, addressLine: address.addressLine },
      };
    }
    const saved = await createAddress(address);
    // Selected from now on, so trying again does not save it twice.
    setAddresses((current) => [...current, saved]);
    setAddressId(saved.id);
    return { addressId: saved.id };
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!method || !totals) return;
    const data = new FormData(event.currentTarget);
    setError(undefined);
    // Report a typing mistake before asking the customer to confirm.
    const problem = guest || addressId === NEW_ADDRESS ? phoneProblem(readAddress(data).phone) : undefined;
    if (problem) {
      setError(problem);
      return;
    }
    setConfirming(data);
  }

  async function submitOrder(data: FormData) {
    setConfirming(undefined);
    if (!method || !totals) return;
    setSubmitting(true);
    setError(undefined);
    try {
      const input = {
        ...(await readDelivery(data)),
        payment: { method },
        expectedTotal: totals.totalAmount,
        couponCode: coupon,
        note: String(data.get("note") ?? "").trim() || undefined,
      };
      // Trying the very same order again reuses the key, so it can never be placed twice.
      const payload = JSON.stringify([input, cartKey]);
      if (attempt.current?.payload !== payload) attempt.current = { payload, key: newUuid() };

      const order = await placeOrder({ ...input, idempotencyKey: attempt.current.key });

      const query = order.trackingToken ? `?token=${encodeURIComponent(order.trackingToken)}` : "";
      router.push(`/checkout/confirmation/${encodeURIComponent(order.orderNumber)}${query}`);
      // The server removes the ordered lines from the cart.
      cart.reload();
    } catch (err) {
      // Plain Errors are our own validation messages.
      setError(err instanceof Error && err.constructor === Error ? err.message : errorMessage(err));
      setSubmitting(false);
      if (err instanceof ApiError && err.status === 409) {
        // Price or stock moved: show the current figures before the customer confirms again.
        attempt.current = undefined;
        cart.reload();
        setQuoteRound((round) => round + 1);
      }
    }
  }

  return (
    <>
      <ConfirmDialog
        open={confirming !== undefined}
        title="Xác nhận đặt hàng?"
        confirmLabel="Đặt hàng"
        cancelLabel="Chưa"
        onConfirm={() => confirming && submitOrder(confirming)}
        onClose={() => setConfirming(undefined)}
      >
        Sau khi đặt, đơn hàng <strong className="text-foreground">không thể bị hủy</strong>.
        {totals && <> Tổng giá trị đơn hàng là {formatPrice(totals.totalAmount)}.</>}
      </ConfirmDialog>
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-10">
          <fieldset>
            <legend className="mb-4 font-serif text-xl">{guest ? "Thông tin liên hệ và giao hàng" : "Địa chỉ giao hàng"}</legend>
            {guest && (
              <div className="mb-4 space-y-4">
                <p className="text-sm text-muted">
                  Bạn đang đặt hàng với tư cách khách.{" "}
                  <a href="/login?next=/checkout" className="text-foreground underline underline-offset-4">
                    Đăng nhập
                  </a>{" "}
                  để sử dụng địa chỉ đã lưu, mã giảm giá và thanh toán khi nhận hàng.
                </p>
                <Field label="Email" name="email" type="email" autoComplete="email" maxLength={254} required />
              </div>
            )}
            {addresses.length > 0 && (
              <div className="space-y-2">
                {addresses.map((address) => (
                  <OptionRow
                    key={address.id}
                    name="addressId"
                    value={address.id}
                    checked={addressId === address.id}
                    onChange={() => setAddressId(address.id)}
                  >
                    <span className="mb-1 block text-xs font-semibold tracking-wide uppercase">{address.label}</span>
                    <AddressLines address={address} />
                  </OptionRow>
                ))}
                <OptionRow
                  name="addressId"
                  value={NEW_ADDRESS}
                  checked={addressId === NEW_ADDRESS}
                  onChange={() => setAddressId(NEW_ADDRESS)}
                >
                  Giao đến địa chỉ mới
                </OptionRow>
              </div>
            )}
            {addressId === NEW_ADDRESS && (
              <div className="mt-4 space-y-4">
                <AddressFields />
                {!guest && (
                  <label className="flex items-center gap-2 text-xs text-muted">
                    <input type="checkbox" name="isDefault" className="accent-foreground" /> Lưu làm địa chỉ mặc định
                  </label>
                )}
              </div>
            )}
          </fieldset>

          <fieldset>
            <legend className="mb-4 font-serif text-xl">Thanh toán</legend>
            <div className="space-y-2">
              {methods.map((option) => (
                <OptionRow
                  key={option.code}
                  name="payment"
                  value={option.code}
                  checked={method === option.code}
                  onChange={() => setMethod(option.code)}
                >
                  {PAYMENT_NAMES[option.code] ?? option.name}
                </OptionRow>
              ))}
            </div>
          </fieldset>

          <TextAreaField label="Ghi chú đơn hàng (không bắt buộc)" name="note" maxLength={500} className="max-w-xl" />
        </div>

        <aside className="h-fit rounded-sm border border-line bg-surface p-6">
          <h2 className="font-serif text-xl">Đơn hàng của bạn</h2>
          <ul className="mt-5 space-y-4">
            {lines.map((item) => (
              <li key={item.id} className="flex items-center gap-3">
                <div className="w-12 shrink-0">
                  <BookCover title={item.title} authorName="" cover={item.cover} image={item.coverUrl} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-serif text-sm">{item.title}</p>
                  <p className="text-xs text-muted">SL {item.quantity}</p>
                </div>
                <span className="text-sm">{formatPrice(item.lineSubtotal)}</span>
              </li>
            ))}
          </ul>
          {!guest && (
            <PromoCode applied={coupon} error={couponRejected ? quoteError : undefined} onChange={setCoupon} />
          )}
          <div className="mt-6 border-t border-line pt-5">
            {totals ? (
              <OrderSummaryRows
                subtotal={totals.subtotal}
                shipping={totals.shippingFee}
                discount={totals.discountAmount}
                total={totals.totalAmount}
              />
            ) : (
              <p className="text-sm text-muted">{quoteError ? "Chưa thể tính tổng tiền." : "Đang tính tổng tiền…"}</p>
            )}
          </div>
          {quoteError && !couponRejected && <p className="mt-4 text-xs text-[#9a3a2a]">{quoteError}</p>}
          {error && <p className="mt-4 text-xs text-[#9a3a2a]">{error}</p>}
          <Button type="submit" size="lg" className="mt-6 w-full" disabled={submitting || cart.pending || !totals}>
            {submitting ? "Đang đặt hàng…" : "Đặt hàng"}
          </Button>
        </aside>
      </form>
    </>
  );
}
