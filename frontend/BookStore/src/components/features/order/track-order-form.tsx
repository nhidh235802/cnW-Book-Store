"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { Field } from "@/components/common/input";
import { trackOrder } from "@/lib/api/checkout";
import { ApiError, errorMessage } from "@/lib/api/client";
import { formatDate } from "@/lib/utils/format-date";
import type { TrackedOrder } from "@/types/order";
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
      setOrder(await trackOrder(String(data.get("order") ?? "").trim(), String(data.get("email") ?? "").trim()));
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 404
          ? "We couldn’t find an order matching those details. Please check the order number and email."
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
        <Field label="Order number" name="order" placeholder="BK-23981" required />
        <Field label="Email" name="email" type="email" placeholder="you@example.com" required />
        <Button type="submit" size="lg" disabled={submitting}>
          {submitting ? "Tracking…" : "Track"}
        </Button>
      </form>

      {error && <p className="mt-8 rounded-[3px] bg-cream px-4 py-3 text-sm text-muted">{error}</p>}

      {order && (
        <div className="mt-8 rounded-sm border border-line bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium">{order.orderNumber}</p>
              {order.estimatedDelivery && (
                <p className="text-xs text-muted">Estimated delivery {formatDate(order.estimatedDelivery)}</p>
              )}
            </div>
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-medium capitalize">
              {order.status.replace(/_/g, " ")}
            </span>
          </div>
          {(order.carrier || order.waybill) && (
            <p className="mt-3 text-xs text-muted">
              {[order.carrier, order.waybill && `Waybill ${order.waybill}`].filter(Boolean).join(" · ")}
            </p>
          )}
          <OrderTimeline steps={order.timeline} className="mt-8" />
        </div>
      )}
    </>
  );
}
