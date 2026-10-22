import { Button } from "@/components/common/button";
import type { PaymentMethod } from "@/types/order";

const brandLabels: Record<PaymentMethod["brand"], string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
};

export function PaymentCard({ method }: { method: PaymentMethod }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="relative flex aspect-[1.6] flex-col justify-between overflow-hidden rounded-lg bg-linear-to-br from-[#2a241d] to-[#5b4630] p-5 text-white shadow-md">
        <div className="flex items-center justify-between">
          <span className="font-serif text-lg">{brandLabels[method.brand]}</span>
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
          <Button variant="outline" size="sm">
            Make default
          </Button>
        )}
        <Button variant="ghost" size="sm">
          Remove
        </Button>
      </div>
    </div>
  );
}
