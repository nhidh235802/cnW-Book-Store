"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { Field } from "@/components/common/input";
import { trackOrder } from "@/lib/api/checkout";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { TrackedOrder } from "@/types/order";
import { OrderStatusBadge } from "./order-card";
import { OrderTimeline } from "./order-timeline";

/** POST /orders/track — a POST so the email never appears in the URL. */
export function TrackOrderForm() {
  const [order, setOrder] = useState<TrackedOrder>();
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setSubmitting(true);
    setError(undefined);
    setOrder(undefined);
    try {
      setOrder(await trackOrder(String(data.get("order") ?? "").trim().toUpperCase(), String(data.get("email") ?? "").trim()));
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 404
          ? "Không tìm thấy đơn hàng khớp với thông tin này. Vui lòng kiểm tra mã đơn hàng và email."
          : errorMessage(err),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <form
        onSubmit={handleSubmit}
        className="grid gap-4 rounded-sm border border-line bg-surface p-6 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      >
        <Field label="Mã đơn hàng" name="order" placeholder="DH261126000001" required />
        <Field label="Email" name="email" type="email" placeholder="ban@example.com" required />
        <Button type="submit" size="lg" disabled={submitting}>
          {submitting ? "Đang tra cứu…" : "Tra cứu"}
        </Button>
      </form>

      {error && <p className="mt-8 rounded-[3px] bg-cream px-4 py-3 text-sm text-muted">{error}</p>}

      {order && (
        <div className="mt-8 rounded-sm border border-line bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-medium">{order.orderNumber}</p>
            <OrderStatusBadge status={order.status} />
          </div>
          <OrderTimeline steps={order.timeline} className="mt-8" />
        </div>
      )}
    </>
  );
}
