import type { CoverStyle } from "./book";

export interface CartItem {
  /** Cart line id, used by PATCH/DELETE /cart/items/{itemId}. */
  id: string;
  bookId: string;
  slug: string;
  title: string;
  authorName: string;
  format: string;
  price: number;
  quantity: number;
  lineSubtotal: number;
  cover: CoverStyle;
  coverUrl?: string;
}

export interface CartSummary {
  itemCount: number;
  subtotal: number;
  shipping: number;
  discount: number;
  tax: number;
  total: number;
  freeShippingThreshold: number;
  qualifiesFreeShipping: boolean;
}

export interface Cart {
  items: CartItem[];
  savedForLater: CartItem[];
  promo?: { code: string; discount: number };
  summary: CartSummary;
}

/** The parts of an address the UI prints. Saved addresses and order addresses both fit. */
export interface PostalAddress {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  district?: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
}

export interface Address extends PostalAddress {
  id: string;
  label: string;
  ward?: string;
  handlingNote?: string;
  isDefault: boolean;
}

export type PaymentBrand = "visa" | "mastercard" | "amex";

export interface PaymentMethod {
  id: string;
  brand: PaymentBrand;
  last4: string;
  holder: string;
  expiry: string;
  isDefault: boolean;
  label?: string;
}

export type OrderStatus = "processing" | "shipped" | "delivered" | "cancelled";

export interface OrderItem {
  bookId: string;
  title: string;
  authorName: string;
  format: string;
  price: number;
  quantity: number;
  cover: CoverStyle;
  coverUrl?: string;
}

export interface OrderTimelineStep {
  step: string;
  title: string;
  description: string;
  at?: string;
  state: "done" | "active" | "pending";
}

export interface Order {
  id: string;
  orderNumber: string;
  date: string;
  status: OrderStatus;
  total: number;
  shipToName: string;
  items: OrderItem[];
}

export interface OrderDetail extends Order {
  subtotal: number;
  shipping: number;
  tax: number;
  discount: number;
  shippingAddress: PostalAddress;
  shippingMethod: string;
  paymentSummary: string;
  timeline: OrderTimelineStep[];
}

export interface TrackedOrder {
  orderNumber: string;
  status: string;
  estimatedDelivery?: string;
  carrier?: string;
  waybill?: string;
  timeline: OrderTimelineStep[];
}

export interface User {
  id: string;
  fullName: string;
  displayName: string;
  email: string;
  phone: string;
  memberSince: string;
  avatarUrl?: string;
}
