import type { CoverStyle } from "./book";

export type CartWarning = "price_changed" | "out_of_stock" | "insufficient_stock" | "unavailable";

export interface CartItem {
  /** Cart line id, used by PATCH/DELETE /cart/items/{itemId}. */
  id: string;
  bookId: string;
  slug: string;
  title: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  lineSubtotal: number;
  /** Ticked for checkout. */
  selected: boolean;
  warning?: CartWarning;
  cover: CoverStyle;
  coverUrl?: string;
}

export interface Cart {
  items: CartItem[];
  /** Number of copies in the cart. */
  itemCount: number;
  /** Total of the ticked lines, before shipping and discount. */
  selectedSubtotal: number;
}

/** The parts of an address the UI prints. Saved addresses and order addresses both fit. */
export interface PostalAddress {
  fullName: string;
  phone: string;
  line1: string;
}

export interface Address extends PostalAddress {
  id: string;
  label: string;
  isDefault: boolean;
}

export interface BankAccount {
  id: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  isDefault: boolean;
}

export type OrderStatus =
  | "pending_payment"
  | "pending_confirmation"
  | "confirmed"
  | "shipping"
  | "delivery_refused"
  | "delivered"
  | "completed"
  | "cancelled"
  | "returned";

export interface OrderItem {
  bookId: string;
  title: string;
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
  /** The API wants the id (not the number) to open a return request or a complaint. */
  orderId: string;
  /** Orders are looked up by number everywhere in the storefront. */
  orderNumber: string;
  date: string;
  status: OrderStatus;
  total: number;
  shipToName: string;
  items: OrderItem[];
  /** A return was approved and the customer still has to say where the money goes. */
  needsRefundForm: boolean;
}

export interface OrderDetail extends Order {
  canComplete: boolean;
  canRequestReturn: boolean;
  returnDeadline: string | null;
  returnRequestId?: string;
  subtotal: number;
  shipping: number;
  discount: number;
  shippingAddress: PostalAddress;
  paymentSummary: string;
  timeline: OrderTimelineStep[];
  /** Set while a bank transfer is awaited. */
  transfer?: BankTransfer;
}

export interface BankTransfer {
  orderNumber: string;
  /** "failed": the last attempt did not go through and can be retried. */
  status: "pending" | "failed";
  /** Test setups only: show the buttons that fake the bank's answer. */
  simulator: boolean;
  amount: number;
  reference: string;
  /** Null once the QR code has expired. */
  qrCodeUrl: string | null;
  expiresAt: string | null;
}

export interface TrackedOrder {
  orderNumber: string;
  status: OrderStatus;
  timeline: OrderTimelineStep[];
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  /** YYYY-MM-DD, "" when not set. */
  birthDate: string;
  memberSince: string;
  avatarUrl?: string;
}
