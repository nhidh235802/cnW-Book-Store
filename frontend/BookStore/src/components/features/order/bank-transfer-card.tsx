"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { formatPrice } from "@/lib/utils/format-price";
import type { BankTransfer } from "@/types/order";

/** QR code and countdown for an order waiting for its bank transfer. */
export function BankTransferCard({ transfer }: { transfer: BankTransfer }) {
  // Set in the browser only: the current time must not be part of the server render.
  const [now, setNow] = useState<number>();

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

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

  return (
    <div className="rounded-sm border border-line bg-surface p-5 text-center">
      <p className="eyebrow">Pay by bank transfer</p>
      <Image
        src={transfer.qrCodeUrl ?? ""}
        alt="Bank transfer QR code"
        width={240}
        height={240}
        unoptimized
        className="mx-auto mt-4 h-60 w-60 object-contain"
      />
      <p className="mt-4 text-lg font-semibold">{formatPrice(transfer.amount)}</p>
      <p className="mt-1 text-sm text-muted">
        Reference <span className="font-medium text-foreground">{transfer.reference}</span>
      </p>
      {left !== undefined && (
        <p className="mt-2 text-sm tabular-nums">
          Pay within {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </p>
      )}
    </div>
  );
}
