// Checkout & Order module, plus the public contact/newsletter forms. Called from client components.
import type { TrackedOrder } from "@/types/order";
import { api } from "./browser";
import type { AvailablePaymentMethodDto, PaymentMethodCode, PlacedOrderDto, QuoteDto, TrackOrderDto } from "./dto";
import { toTrackedOrder } from "./mappers";

/** GET /payment-methods/available — guests can only pay by bank transfer. */
export function getAvailablePaymentMethods() {
  return api.get<AvailablePaymentMethodDto[]>("/payment-methods/available");
}

/** POST /checkout/quote — prices the ticked cart lines. Coupons are for signed-in users only. */
export function getQuote(method: PaymentMethodCode, couponCode?: string) {
  return api.post<QuoteDto>("/checkout/quote", { payment: { method }, couponCode });
}

export interface PlaceOrderInput {
  payment: { method: PaymentMethodCode };
  /** Total shown to the customer; the order is refused if it no longer matches. */
  expectedTotal: number;
  /** Same key + same input = same order, so a lost response can be retried safely. */
  idempotencyKey: string;
  couponCode?: string;
  note?: string;
  /** Signed-in users. */
  addressId?: string;
  /** Guests. */
  contact?: { email: string; phone: string };
  shippingAddress?: { recipientName: string; addressLine: string };
}

/** POST /orders */
export function placeOrder(input: PlaceOrderInput) {
  return api.post<PlacedOrderDto>("/orders", input);
}

/** POST /orders/{orderNumber}/simulate-payment — test setups only. `token` is for guest orders. */
export function simulatePayment(orderNumber: string, outcome: "success" | "fail", token?: string) {
  return api.post<PlacedOrderDto>(`/orders/${encodeURIComponent(orderNumber)}/simulate-payment`, { outcome, token });
}

/** POST /orders/{orderNumber}/retry-payment — after a failed attempt, before the deadline. */
export function retryPayment(orderNumber: string, token?: string) {
  return api.post<PlacedOrderDto>(`/orders/${encodeURIComponent(orderNumber)}/retry-payment`, { token });
}

/** POST /orders/track (guest orders) */
export async function trackOrder(orderNumber: string, email: string): Promise<TrackedOrder> {
  return toTrackedOrder(await api.post<TrackOrderDto>("/orders/track", { orderNumber, email }));
}

/** POST /contact */
export function sendContactMessage(input: {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}) {
  // `accessToken` comes back only when the message was sent without signing in.
  return api.post<{ id: string; accessToken?: string }>("/contact", input);
}

/** POST /newsletter/subscribe */
export function subscribeNewsletter(email: string) {
  return api.post<unknown>("/newsletter/subscribe", { email });
}
