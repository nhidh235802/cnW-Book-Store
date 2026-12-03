"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/common/button";
import { errorMessage } from "@/lib/api/client";
import { fetchOrders } from "@/lib/api/me";
import { usePolling } from "@/lib/hooks/use-polling";
import { ORDER_PAGE_SIZE, ORDER_REFRESH_MS, isOrderOpen } from "@/lib/utils/order-status";
import type { Order } from "@/types/order";
import { OrderCard } from "./order-card";

interface OrderListProps {
  /** First page, rendered on the server. */
  initialOrders: Order[];
  initialTotal: number;
}

/** Orders, loaded page by page while scrolling; statuses update by themselves. */
export function OrderList({ initialOrders, initialTotal }: OrderListProps) {
  const [orders, setOrders] = useState(initialOrders);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const sentinel = useRef<HTMLDivElement>(null);
  // One request at a time, so a status refresh cannot overwrite a page that is being added.
  const busy = useRef(false);
  const hasMore = orders.length < total;

  async function loadMore() {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setError(undefined);
    try {
      const page = Math.floor(orders.length / ORDER_PAGE_SIZE) + 1;
      const next = await fetchOrders(page, ORDER_PAGE_SIZE);
      const known = new Set(orders.map((order) => order.orderNumber));
      if (next.orders.length > 0 && !next.orders.some((order) => known.has(order.orderNumber))) {
        setOrders([...orders, ...next.orders]);
        setTotal(next.total);
      } else {
        // An order was added or removed meanwhile and the pages have shifted: start over in one go.
        const fresh = await fetchOrders(1, page * ORDER_PAGE_SIZE);
        setOrders(fresh.orders);
        setTotal(fresh.total);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  async function refresh() {
    if (busy.current) return;
    busy.current = true;
    try {
      // Reloads everything on screen, in whole pages so that loadMore stays aligned.
      const pages = Math.max(1, Math.ceil(orders.length / ORDER_PAGE_SIZE));
      const fresh = await fetchOrders(1, pages * ORDER_PAGE_SIZE);
      setOrders(fresh.orders);
      setTotal(fresh.total);
    } catch {
      // Keep what is shown; the next round tries again.
    } finally {
      busy.current = false;
    }
  }

  usePolling(
    refresh,
    ORDER_REFRESH_MS,
    orders.some((order) => isOrderOpen(order.status)),
  );

  const onReachEnd = useEffectEvent(loadMore);
  useEffect(() => {
    const target = sentinel.current;
    if (!target || !hasMore || error) return;
    // Observing again after each page also covers a page too short to push the sentinel away.
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && onReachEnd(), {
      rootMargin: "300px",
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, error, orders.length, loading]);

  if (orders.length === 0) {
    return <p className="text-sm text-muted">You haven’t placed an order yet.</p>;
  }

  return (
    <div className="space-y-3">
      {orders.map((order) => (
        <OrderCard key={order.orderNumber} order={order} />
      ))}
      <div ref={sentinel} aria-live="polite">
        {loading && <p className="py-4 text-center text-sm text-muted">Loading more orders…</p>}
        {error && (
          <p className="py-4 text-center text-xs text-[#9a3a2a]">
            {error}{" "}
            <Button variant="ghost" size="sm" onClick={loadMore}>
              Try again
            </Button>
          </p>
        )}
      </div>
    </div>
  );
}
