import { Button } from "@/components/common/button";
import type { Address } from "@/types/order";

export function AddressLines({ address }: { address: Address }) {
  return (
    <address className="text-sm leading-relaxed text-muted not-italic">
      <span className="font-medium text-foreground">{address.fullName}</span>
      <br />
      {address.line1}
      <br />
      {address.city} {address.postalCode}, {address.country}
      <br />
      {address.phone}
    </address>
  );
}

export function AddressCard({ address }: { address: Address }) {
  return (
    <div className="flex flex-col rounded-sm border border-line bg-surface p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-serif text-lg">{address.label}</h3>
        {address.isDefault && (
          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium">Default</span>
        )}
      </div>
      <AddressLines address={address} />
      <div className="mt-5 flex gap-2">
        <Button variant="outline" size="sm">
          Edit
        </Button>
        {!address.isDefault && (
          <Button variant="ghost" size="sm">
            Set as default
          </Button>
        )}
      </div>
    </div>
  );
}
