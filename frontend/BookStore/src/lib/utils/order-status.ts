import type { OrderStatus } from "@/types/order";

/** Order lists load this many orders at a time. */
export const ORDER_PAGE_SIZE = 10;

/** How often open order pages look for a new status. */
export const ORDER_REFRESH_MS = 10_000;

const FINAL: OrderStatus[] = ["completed", "cancelled", "returned"];

/** True while the status of the order can still change. */
export function isOrderOpen(status: OrderStatus) {
  return !FINAL.includes(status);
}
