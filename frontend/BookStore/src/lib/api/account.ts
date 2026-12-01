// Signed-in customer queries for Server Components (Account + My Orders modules).
// They read the session cookie, so pages using them render behind a <Suspense> boundary.
import type { Address, BankAccount, Order, OrderDetail, User } from "@/types/order";
import { ApiError, isNotFound } from "./client";
import type {
  AddressDto,
  BankAccountDto,
  MemberOrderDetailDto,
  MemberOrderDto,
  PlacedOrderDto,
  UserProfileDto,
} from "./dto";
import { toAddress, toOrder, toOrderDetail, toUser } from "./mappers";
import { userRequest, visitorRequest } from "./server";

/** GET /auth/me */
export async function getCurrentUser(): Promise<User> {
  const { data } = await userRequest<UserProfileDto>("/auth/me");
  return toUser(data);
}

export interface OrderList {
  orders: Order[];
  total: number;
}

/** GET /users/me/orders (newest first, largest page the API allows). */
export async function getOrders(): Promise<OrderList> {
  const { data, meta } = await userRequest<MemberOrderDto[]>("/users/me/orders", {
    query: { page: 1, limit: 100 },
  });
  return { orders: data.map(toOrder), total: meta?.total ?? data.length };
}

/** GET /users/me/orders/{orderNumber} */
export async function getOrderByNumber(orderNumber: string): Promise<OrderDetail | undefined> {
  try {
    const { data } = await userRequest<MemberOrderDetailDto>(
      `/users/me/orders/${encodeURIComponent(orderNumber)}`,
    );
    return toOrderDetail(data);
  } catch (error) {
    // 422: not an order number at all.
    if (isNotFound(error) || (error instanceof ApiError && error.status === 422)) return undefined;
    throw error;
  }
}

/** GET /orders/confirmation/{orderNumber} — guests need the tracking token they got with the order. */
export async function getOrderConfirmation(
  orderNumber: string,
  token: string | undefined,
): Promise<PlacedOrderDto | undefined> {
  try {
    const { data } = await visitorRequest<PlacedOrderDto>(
      `/orders/confirmation/${encodeURIComponent(orderNumber)}`,
      { query: { token } },
    );
    return data;
  } catch (error) {
    if (isNotFound(error) || (error instanceof ApiError && error.status === 422)) return undefined;
    throw error;
  }
}

/** GET /users/me/addresses */
export async function getAddresses(): Promise<Address[]> {
  const { data } = await userRequest<AddressDto[]>("/users/me/addresses");
  return data.map(toAddress);
}

/** GET /users/me/bank-accounts */
export async function getBankAccounts(): Promise<BankAccount[]> {
  const { data } = await userRequest<BankAccountDto[]>("/users/me/bank-accounts");
  return data.map(({ id, bankName, accountNumber, accountName, isDefault }) => ({
    id,
    bankName,
    accountNumber,
    accountName,
    isDefault,
  }));
}
