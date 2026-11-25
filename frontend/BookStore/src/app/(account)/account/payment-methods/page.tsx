import type { Metadata } from "next";
import { Button } from "@/components/common/button";
import { Icon } from "@/components/common/icon";
import { AccountSection } from "@/components/features/account/account-section";
import { PaymentCard } from "@/components/features/payment/payment-card";
import { getPaymentMethods } from "@/lib/api/account";

export const metadata: Metadata = { title: "Payment methods" };

export default async function PaymentMethodsPage() {
  const methods = await getPaymentMethods();

  return (
    <AccountSection
      title="Payment methods"
      description="Cards saved for faster checkout."
      action={
        <Button size="sm">
          <Icon name="plus" size={12} /> Add card
        </Button>
      }
    >
      {methods.length === 0 && <p className="text-sm text-muted">No saved cards yet.</p>}
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {methods.map((method) => (
          <PaymentCard key={method.id} method={method} />
        ))}
      </div>
    </AccountSection>
  );
}
