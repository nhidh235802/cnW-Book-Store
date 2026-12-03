// Signed-in customer queries for Server Components (Account + My Orders modules).
// They read the session cookie, so pages using them render behind a <Suspense> boundary.
import type { Address, BankAccount, Order, OrderDetail, User } from "@/types/order";
import { ApiError, isNotFound } from "./client";
import type {
  AddressDto,
  BankAccountDto,
  ContactMessageDto,
  MemberComplaintDetailDto,
  MemberComplaintDto,
  MemberOrderDetailDto,
  MemberOrderDto,
  MemberReturnDto,
  MemberReviewDto,
  PageMeta,
  PlacedOrderDto,
  SavedArticleDto,
  TransactionDto,
  UserProfileDto,
} from "./dto";
import { toAddress, toBlogPost, toOrder, toOrderDetail, toUser } from "./mappers";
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

/** GET /users/me/orders (first page, newest first). */
export async function getOrders(limit = 100): Promise<OrderList> {
  const { data, meta } = await userRequest<MemberOrderDto[]>("/users/me/orders", {
    query: { page: 1, limit },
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

/** GET /users/me/return-requests/{id} */
export async function getReturnRequest(id: string): Promise<MemberReturnDto> {
  const { data } = await userRequest<MemberReturnDto>(`/users/me/return-requests/${encodeURIComponent(id)}`);
  return data;
}

/** GET /users/me/transactions (newest first). */
export async function getTransactions(
  page: number,
  kind?: TransactionDto["kind"],
): Promise<{ transactions: TransactionDto[]; meta?: PageMeta }> {
  const { data, meta } = await userRequest<TransactionDto[]>("/users/me/transactions", {
    query: { page, limit: 20, kind },
  });
  return { transactions: data, meta };
}

/** GET /users/me/complaints (newest first). */
export async function getComplaints(page: number): Promise<{ complaints: MemberComplaintDto[]; meta?: PageMeta }> {
  const { data, meta } = await userRequest<MemberComplaintDto[]>("/users/me/complaints", {
    query: { page, limit: 20 },
  });
  return { complaints: data, meta };
}

/** GET /users/me/complaints/{id} */
export async function getComplaint(id: string): Promise<MemberComplaintDetailDto | undefined> {
  try {
    const { data } = await userRequest<MemberComplaintDetailDto>(`/users/me/complaints/${encodeURIComponent(id)}`);
    return data;
  } catch (error) {
    // 422: not an id at all.
    if (isNotFound(error) || (error instanceof ApiError && error.status === 422)) return undefined;
    throw error;
  }
}

/** GET /me/saved-articles (last saved first). */
export async function getSavedArticles(page: number) {
  const { data, meta } = await userRequest<SavedArticleDto[]>("/me/saved-articles", { query: { page, limit: 10 } });
  return { posts: data.map((saved) => toBlogPost(saved.post)), meta };
}

/** GET /me/contact-messages (newest first). */
export async function getContactMessages(page: number): Promise<{ messages: ContactMessageDto[]; meta?: PageMeta }> {
  const { data, meta } = await userRequest<ContactMessageDto[]>("/me/contact-messages", {
    query: { page, limit: 20 },
  });
  return { messages: data, meta };
}

/** GET /me/contact-messages/{id} */
export async function getContactMessage(id: string): Promise<ContactMessageDto | undefined> {
  try {
    const { data } = await userRequest<ContactMessageDto>(`/me/contact-messages/${encodeURIComponent(id)}`);
    return data;
  } catch (error) {
    // 422: not an id at all.
    if (isNotFound(error) || (error instanceof ApiError && error.status === 422)) return undefined;
    throw error;
  }
}

/** GET /users/me/reviews (newest first). */
export async function getMyReviews(page: number): Promise<{ reviews: MemberReviewDto[]; meta?: PageMeta }> {
  const { data, meta } = await userRequest<MemberReviewDto[]>("/users/me/reviews", { query: { page, limit: 20 } });
  return { reviews: data, meta };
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
