// Checkout & Order module, plus the public contact/newsletter forms. Called from client components.
import type { TrackedOrder } from "@/types/order";
import { api } from "./browser";
import type {
  AvailablePaymentMethodDto,
  PlacedOrderDto,
  QuoteDto,
  ShippingMethodDto,
  TrackOrderDto,
} from "./dto";
import { toTrackedOrder } from "./mappers";

/** GET /shipping-methods */
export function getShippingMethods(country?: string, postalCode?: string) {
  return api.get<ShippingMethodDto[]>("/shipping-methods", { country, postalCode });
}

/** GET /payment-methods/available */
export function getAvailablePaymentMethods() {
  return api.get<AvailablePaymentMethodDto[]>("/payment-methods/available");
}

/** POST /checkout/quote (signed-in user: by saved address id). */
export function getQuote(input: { addressId: string; shippingMethod: string; promoCode?: string | null }) {
  return api.post<QuoteDto>("/checkout/quote", input);
}

/** POST /payments/intent */
export function createPaymentIntent(input: { method: string; amount: number; currency: string; returnUrl?: string }) {
  return api.post<{ paymentIntentId: string; clientSecret: string; approvalUrl: string | null }>(
    "/payments/intent",
    input,
  );
}

export interface PlaceOrderInput {
  addressId: string;
  billingAddressId?: string | null;
  shippingMethod: string;
  paymentMethodId?: string;
  paymentMethod?: string;
  paymentIntentId?: string;
  promoCode?: string | null;
  note?: string;
}

/** POST /orders (User). */
export function placeOrder(input: PlaceOrderInput) {
  return api.post<PlacedOrderDto>("/orders", input);
}

/** POST /orders/track */
export async function trackOrder(orderNumber: string, email: string): Promise<TrackedOrder> {
  return toTrackedOrder(await api.post<TrackOrderDto>("/orders/track", { orderNumber, email }));
}

/** POST /contact */
export function sendContactMessage(input: { name: string; email: string; phone?: string; message: string }) {
  return api.post<{ id: string; status: string }>("/contact", input);
}

/** POST /newsletter/subscribe */
export function subscribeNewsletter(email: string) {
  return api.post<{ message: string }>("/newsletter/subscribe", { email });
}
