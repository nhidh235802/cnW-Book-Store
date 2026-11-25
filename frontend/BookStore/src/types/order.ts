import type { StaticImageData } from "next/image";
import type { CoverStyle } from "./book";

export interface CartItem {
  bookId: string;
  slug: string;
  title: string;
  authorName: string;
  price: number;
  cover: CoverStyle;
  coverImage?: StaticImageData | string;
  quantity: number;
}

export interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  city: string;
  country: string;
  postalCode: string;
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
}

export type OrderStatus = "processing" | "shipped" | "delivered" | "cancelled";

export interface OrderItem {
  bookId: string;
  slug: string;
  title: string;
  authorName: string;
  price: number;
  quantity: number;
  cover: CoverStyle;
  coverImage?: StaticImageData | string;
}

export interface Order {
  id: string;
  orderNumber: string;
  email: string;
  date: string;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  total: number;
  shippingAddress: Address;
  paymentSummary: string;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  memberSince: string;
}
