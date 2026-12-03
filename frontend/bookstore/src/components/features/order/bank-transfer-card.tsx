"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/common/button";
import { retryPayment, simulatePayment } from "@/lib/api/checkout";
import { errorMessage } from "@/lib/api/client";
import { formatPrice } from "@/lib/utils/format-price";
import type { BankTransfer } from "@/types/order";

/**
 * QR code and countdown for an order waiting for its bank transfer.
 * `token` is the guest tracking token from the confirmation link.
 */
export function BankTransferCard({ transfer, token }: { transfer: BankTransfer; token?: string }) {
  const router = useRouter();
  // Set in the browser only: the current time must not be part of the server render.
  const [now, setNow] = useState<number>();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const [refreshing, startRefresh] = useTransition();
  const busy = sending || refreshing;

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  /** Sends a payment action, then re-renders the server page with the order as it now is. */
  async function run(action: () => Promise<unknown>) {
    setSending(true);
    setError(undefined);
    try {
      await action();
    } catch (cause) {
      setError(errorMessage(cause));
    }
    // Also after an error: the order may have expired or been paid meanwhile.
    startRefresh(() => router.refresh());
    setSending(false);
  }

  const left = transfer.expiresAt && now ? Math.floor((new Date(transfer.expiresAt).getTime() - now) / 1000) : undefined;
  const expired = !transfer.qrCodeUrl || (left !== undefined && left <= 0);

  if (expired) {
    return (
      <p className="rounded-[3px] bg-cream px-4 py-3 text-sm text-muted">
        The payment window for this order has closed. If you have already paid, please contact us with the reference{" "}
        <span className="font-medium text-foreground">{transfer.reference}</span>.
      </p>
    );
  }

  const failed = transfer.status === "failed";

  return (
    <div className="rounded-sm border border-line bg-surface p-5 text-center">
      <p className="eyebrow">Pay by bank transfer</p>
      {failed ? (
        <p role="alert" className="mt-4 text-sm text-[#9a3a2a]">
          The payment didn’t go through. You can try again with the same QR code before the time runs out.
        </p>
      ) : (
        <Image
          src={transfer.qrCodeUrl ?? ""}
          alt="Bank transfer QR code"
          width={240}
          height={240}
          unoptimized
          className="mx-auto mt-4 h-60 w-60 object-contain"
        />
      )}
      <p className="mt-4 text-lg font-semibold">{formatPrice(transfer.amount)}</p>
      <p className="mt-1 text-sm text-muted">
        Reference <span className="font-medium text-foreground">{transfer.reference}</span>
      </p>
      {left !== undefined && (
        <p className="mt-2 text-sm tabular-nums">
          Pay within {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </p>
      )}
      {failed && (
        <Button size="sm" className="mt-4" disabled={busy} onClick={() => run(() => retryPayment(transfer.orderNumber, token))}>
          Try again
        </Button>
      )}
      {!failed && transfer.simulator && (
        <div className="mt-4 border-t border-line pt-4">
          <p className="text-xs text-muted">Test mode: no real money is moved.</p>
          <div className="mt-3 flex flex-wrap justify-center gap-3">
            <Button size="sm" disabled={busy} onClick={() => run(() => simulatePayment(transfer.orderNumber, "success", token))}>
              Pay
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => run(() => simulatePayment(transfer.orderNumber, "fail", token))}
            >
              Simulate fail
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-xs text-[#9a3a2a]">
          {error}
        </p>
      )}
    </div>
  );
}
