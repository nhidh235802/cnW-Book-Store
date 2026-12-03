import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountSection } from "@/components/features/account/account-section";
import { AddressCard } from "@/components/features/address/address-card";
import { NewAddressForm } from "@/components/features/address/new-address-form";
import { getAddresses } from "@/lib/api/account";

export const metadata: Metadata = { title: "Addresses" };

// Reads the session, so it streams in behind <Suspense> and the heading shows at once.
async function SavedAddresses() {
  const addresses = await getAddresses();

  return (
    <>
      {addresses.length === 0 && <p className="text-sm text-muted">No saved addresses yet.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {addresses.map((address) => (
          <AddressCard key={address.id} address={address} />
        ))}
      </div>
    </>
  );
}

export default function AddressesPage() {
  return (
    <AccountSection title="Addresses" description="Where we send your parcels.">
      <NewAddressForm />
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <SavedAddresses />
      </Suspense>
    </AccountSection>
  );
}
