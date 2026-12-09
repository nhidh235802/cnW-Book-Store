import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountSection } from "@/components/features/account/account-section";
import { AddressCard } from "@/components/features/address/address-card";
import { NewAddressForm } from "@/components/features/address/new-address-form";
import { getAddresses } from "@/lib/api/account";

export const metadata: Metadata = { title: "Địa chỉ" };

// Reads the session, so it streams in behind <Suspense> and the heading shows at once.
async function SavedAddresses() {
  const addresses = await getAddresses();

  return (
    <>
      {addresses.length === 0 && <p className="text-sm text-muted">Bạn chưa lưu địa chỉ nào.</p>}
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
    <AccountSection title="Địa chỉ" description="Địa chỉ nhận hàng của bạn.">
      <NewAddressForm />
      <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
        <SavedAddresses />
      </Suspense>
    </AccountSection>
  );
}
