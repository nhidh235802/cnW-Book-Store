import type { Metadata } from "next";
import { AccountSection } from "@/components/features/account/account-section";
import { AddressCard } from "@/components/features/address/address-card";
import { NewAddressForm } from "@/components/features/address/new-address-form";
import { getAddresses } from "@/lib/api/account";

export const metadata: Metadata = { title: "Addresses" };

export default async function AddressesPage() {
  const addresses = await getAddresses();

  return (
    <AccountSection title="Addresses" description="Where we send your parcels.">
      <NewAddressForm />
      {addresses.length === 0 && <p className="text-sm text-muted">No saved addresses yet.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {addresses.map((address) => (
          <AddressCard key={address.id} address={address} />
        ))}
      </div>
    </AccountSection>
  );
}
