"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/common/button";
import { errorMessage } from "@/lib/api/client";
import { deletePaymentMethod, setDefaultPaymentMethod } from "@/lib/api/me";
import type { PaymentMethod } from "@/types/order";

const brandLabels: Record<PaymentMethod["brand"], string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
};

export function PaymentCard({ method }: { method: PaymentMethod }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="relative flex aspect-[1.6] flex-col justify-between overflow-hidden rounded-lg bg-linear-to-br from-[#2a241d] to-[#5b4630] p-5 text-white shadow-md">
        <div className="flex items-center justify-between">
          <span className="font-serif text-lg">{method.label ?? brandLabels[method.brand] ?? method.brand}</span>
          {method.isDefault && (
            <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px]">Default</span>
          )}
        </div>
        <p className="font-mono text-lg tracking-[0.2em]">•••• •••• •••• {method.last4}</p>
        <div className="flex justify-between text-[10px] tracking-wider text-white/70 uppercase">
          <span>{method.holder}</span>
          <span>Exp {method.expiry}</span>
        </div>
      </div>
      <div className="flex gap-2">
        {!method.isDefault && (
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => run(() => setDefaultPaymentMethod(method.id))}
          >
            Make default
          </Button>
        )}
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(() => deletePaymentMethod(method.id))}>
          Remove
        </Button>
      </div>
      {error && <p className="text-xs text-[#9a3a2a]">{error}</p>}
    </div>
  );
}
