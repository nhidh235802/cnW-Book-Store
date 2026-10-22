import type { Metadata } from "next";
import { AccountSection } from "@/components/features/account/account-section";
import { OrderCard } from "@/components/features/order/order-card";
import { getOrders } from "@/lib/api/account";

export const metadata: Metadata = { title: "Orders" };

export default async function OrdersPage() {
  const orders = await getOrders();

  return (
    <AccountSection title="Orders" description="Every volume you’ve brought home, newest first.">
      <div className="space-y-3">
        {orders.map((order) => (
          <OrderCard key={order.id} order={order} />
        ))}
      </div>
    </AccountSection>
  );
}
