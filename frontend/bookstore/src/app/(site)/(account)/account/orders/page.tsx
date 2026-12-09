import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountSection } from "@/components/features/account/account-section";
import { OrderList } from "@/components/features/order/order-list";
import { getOrders } from "@/lib/api/account";
import { ORDER_PAGE_SIZE } from "@/lib/utils/order-status";

export const metadata: Metadata = { title: "Đơn hàng" };

// Reads the session, so it streams in behind <Suspense> and the heading shows at once.
async function Orders() {
  const { orders, total } = await getOrders(ORDER_PAGE_SIZE);
  return <OrderList initialOrders={orders} initialTotal={total} />;
}

export default function OrdersPage() {
  return (
    <AccountSection title="Đơn hàng" description="Danh sách đơn hàng của bạn, mới nhất trước.">
      <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
        <Orders />
      </Suspense>
    </AccountSection>
  );
}
