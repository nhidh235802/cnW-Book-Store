// Signed-in customer queries for Server Components (Account + My Orders modules).
// They read the session cookie, so pages using them render behind a <Suspense> boundary.
import type { Address, Order, OrderDetail, PaymentMethod, User } from "@/types/order";
import { isNotFound } from "./client";
import type {
  AddressDto,
  OrderConfirmationDto,
  OrderDetailDto,
  OrderSummaryDto,
  PaymentMethodDto,
  UserProfileDto,
} from "./dto";
import { toAddress, toOrder, toOrderDetail, toPaymentMethod, toUser } from "./mappers";
import { userRequest } from "./server";

/** GET /me */
export async function getCurrentUser(): Promise<User> {
  const { data } = await userRequest<UserProfileDto>("/me");
  return toUser(data);
}

export interface OrderList {
  orders: Order[];
  total: number;
}

/** GET /me/orders (newest first, largest page the API allows). */
export async function getOrders(): Promise<OrderList> {
  const { data, meta } = await userRequest<OrderSummaryDto[]>("/me/orders", {
    query: { status: "all", page: 1, limit: 50 },
  });
  return { orders: data.map(toOrder), total: meta?.total ?? data.length };
}

/** GET /me/orders/{id} — accepts a uuid or an order number. */
export async function getOrderById(id: string): Promise<OrderDetail | undefined> {
  try {
    const { data } = await userRequest<OrderDetailDto>(`/me/orders/${encodeURIComponent(id)}`);
    return toOrderDetail(data);
  } catch (error) {
    if (isNotFound(error)) return undefined;
    throw error;
  }
}

/** GET /orders/confirmation/{orderNumber} */
export async function getOrderConfirmation(orderNumber: string): Promise<OrderConfirmationDto | undefined> {
  try {
    const { data } = await userRequest<OrderConfirmationDto>(
      `/orders/confirmation/${encodeURIComponent(orderNumber)}`,
    );
    return data;
  } catch (error) {
    if (isNotFound(error)) return undefined;
    throw error;
  }
}

/** GET /me/addresses */
export async function getAddresses(): Promise<Address[]> {
  const { data } = await userRequest<AddressDto[]>("/me/addresses");
  return data.map(toAddress);
}

/** GET /me/payment-methods */
export async function getPaymentMethods(): Promise<PaymentMethod[]> {
  const { data } = await userRequest<PaymentMethodDto[]>("/me/payment-methods");
  return data.map(toPaymentMethod);
}
