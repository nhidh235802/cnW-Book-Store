"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/common/button";
import { errorMessage } from "@/lib/api/client";
import { deleteAddress, setDefaultAddress } from "@/lib/api/me";
import type { Address, PostalAddress } from "@/types/order";

export function AddressLines({ address }: { address: PostalAddress }) {
  const locality = [address.district, address.city, address.state].filter(Boolean).join(", ");
  return (
    <address className="text-sm leading-relaxed text-muted not-italic">
      <span className="font-medium text-foreground">{address.fullName}</span>
      <br />
      {address.line1}
      {address.line2 && (
        <>
          <br />
          {address.line2}
        </>
      )}
      <br />
      {locality} {address.postalCode}, {address.country}
      <br />
      {address.phone}
    </address>
  );
}

export function AddressCard({ address }: { address: Address }) {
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
    <div className="flex flex-col rounded-sm border border-line bg-surface p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-serif text-lg">{address.label}</h3>
        {address.isDefault && (
          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium">Default</span>
        )}
      </div>
      <AddressLines address={address} />
      {address.handlingNote && <p className="mt-2 text-xs text-muted italic">{address.handlingNote}</p>}
      <div className="mt-5 flex gap-2">
        {!address.isDefault && (
          <Button variant="outline" size="sm" disabled={busy} onClick={() => run(() => setDefaultAddress(address.id))}>
            Set as default
          </Button>
        )}
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(() => deleteAddress(address.id))}>
          Remove
        </Button>
      </div>
      {error && <p className="mt-2 text-xs text-[#9a3a2a]">{error}</p>}
    </div>
  );
}
