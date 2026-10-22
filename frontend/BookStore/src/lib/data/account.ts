// Mock data for the signed-in customer until the backend API is wired up.
import type { Address, Order, PaymentMethod, User } from "@/types/order";
import { books } from "./catalog";

export const currentUser: User = {
  id: "u1",
  fullName: "Hoang Phuong Thao",
  email: "reader@cnwbooks.com",
  phone: "+84 912 345 678",
  memberSince: "2023-03-18",
};

export const addresses: Address[] = [
  {
    id: "a1",
    label: "Home",
    fullName: "Hoang Phuong Thao",
    phone: "+84 912 345 678",
    line1: "1 Dai Co Viet, Hai Ba Trung",
    city: "Hanoi",
    country: "Vietnam",
    postalCode: "100000",
    isDefault: true,
  },
  {
    id: "a2",
    label: "Office",
    fullName: "Hoang Phuong Thao",
    phone: "+84 912 345 678",
    line1: "54 Lieu Giai, Ba Dinh",
    city: "Hanoi",
    country: "Vietnam",
    postalCode: "100000",
    isDefault: false,
  },
];

export const paymentMethods: PaymentMethod[] = [
  { id: "p1", brand: "visa", last4: "4242", holder: "HOANG PHUONG THAO", expiry: "08/27", isDefault: true },
  { id: "p2", brand: "mastercard", last4: "5100", holder: "HOANG PHUONG THAO", expiry: "11/26", isDefault: false },
];

function orderItem(bookId: string, quantity: number) {
  const book = books.find((b) => b.id === bookId)!;
  return {
    bookId: book.id,
    slug: book.slug,
    title: book.title,
    authorName: book.authorName,
    price: book.price,
    quantity,
    cover: book.cover,
    coverImage: book.coverImage,
  };
}

function buildOrder(
  data: Omit<Order, "subtotal" | "shipping" | "total" | "shippingAddress" | "email">,
): Order {
  const subtotal = data.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shipping = subtotal >= 50 ? 0 : 5;
  return {
    ...data,
    email: currentUser.email,
    subtotal,
    shipping,
    total: subtotal + shipping,
    shippingAddress: addresses[0],
  };
}

export const orders: Order[] = [
  buildOrder({
    id: "o3",
    orderNumber: "BK-24107",
    date: "2024-10-18",
    status: "processing",
    items: [orderItem("b6", 1), orderItem("b9", 1)],
    paymentSummary: "Visa •••• 4242",
  }),
  buildOrder({
    id: "o2",
    orderNumber: "BK-23981",
    date: "2024-09-30",
    status: "shipped",
    items: [orderItem("b1", 1), orderItem("b5", 2)],
    paymentSummary: "Visa •••• 4242",
  }),
  buildOrder({
    id: "o1",
    orderNumber: "BK-23512",
    date: "2024-08-11",
    status: "delivered",
    items: [orderItem("b3", 1)],
    paymentSummary: "Mastercard •••• 5100",
  }),
];
