import type { Metadata } from "next";
import { AccountSection } from "@/components/features/account/account-section";
import { OrderList } from "@/components/features/order/order-list";
import { getOrders } from "@/lib/api/account";
import { ORDER_PAGE_SIZE } from "@/lib/utils/order-status";

export const metadata: Metadata = { title: "Orders" };

export default async function OrdersPage() {
  const { orders, total } = await getOrders(ORDER_PAGE_SIZE);

  return (
    <AccountSection title="Orders" description="Every volume you’ve brought home, newest first.">
      <OrderList initialOrders={orders} initialTotal={total} />
    </AccountSection>
  );
}
