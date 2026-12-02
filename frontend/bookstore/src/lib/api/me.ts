// Account mutations and wishlist calls made from client components (User role).
import type { Address, BankAccount, Order } from "@/types/order";
import type { Book } from "@/types/book";
import { api, browserRequest } from "./browser";
import type { AddressDto, BankAccountDto, FavoriteDto, MemberOrderDto, UserProfileDto } from "./dto";
import { toAddress, toBook, toOrder } from "./mappers";

/** PATCH /users/me */
export function updateProfile(input: { fullName: string; phone: string | null; birthDate: string | null }) {
  return api.patch<UserProfileDto>("/users/me", input);
}

// ---- Addresses -------------------------------------------------------------

export interface AddressInput {
  label: string | null;
  recipientName: string;
  phone: string;
  addressLine: string;
  isDefault: boolean;
}

/** POST /users/me/addresses */
export async function createAddress(input: AddressInput): Promise<Address> {
  return toAddress(await api.post<AddressDto>("/users/me/addresses", input));
}

/** PATCH /users/me/addresses/{id}/default */
export function setDefaultAddress(id: string) {
  return api.patch<AddressDto>(`/users/me/addresses/${id}/default`);
}

/** DELETE /users/me/addresses/{id} */
export function deleteAddress(id: string) {
  return api.delete<unknown>(`/users/me/addresses/${id}`);
}

// ---- Bank accounts (refunds) -----------------------------------------------

export type BankAccountInput = Omit<BankAccount, "id">;

/** POST /users/me/bank-accounts */
export function createBankAccount(input: BankAccountInput) {
  return api.post<BankAccountDto>("/users/me/bank-accounts", input);
}

/** PATCH /users/me/bank-accounts/{id}/default */
export function setDefaultBankAccount(id: string) {
  return api.patch<BankAccountDto>(`/users/me/bank-accounts/${id}/default`);
}

/** DELETE /users/me/bank-accounts/{id} */
export function deleteBankAccount(id: string) {
  return api.delete<unknown>(`/users/me/bank-accounts/${id}`);
}

// ---- Orders ----------------------------------------------------------------

/** GET /users/me/orders (newest first); `limit` may exceed the API's maximum of 100 per page. */
export async function fetchOrders(page: number, limit: number): Promise<{ orders: Order[]; total: number }> {
  const load = (p: number, size: number) =>
    browserRequest<MemberOrderDto[]>("/users/me/orders", { query: { page: p, limit: size } });
  if (limit <= 100) {
    const { data, meta } = await load(page, limit);
    return { orders: data.map(toOrder), total: meta?.total ?? data.length };
  }
  const pages = await Promise.all(Array.from({ length: Math.ceil(limit / 100) }, (_, i) => load(i + 1, 100)));
  return {
    orders: pages.flatMap((result) => result.data.map(toOrder)).slice(0, limit),
    total: pages[0].meta?.total ?? 0,
  };
}

// ---- Wishlist --------------------------------------------------------------

/** GET /users/me/favorites (every page, newest first). */
export async function fetchWishlist(): Promise<Book[]> {
  const load = (page: number) =>
    browserRequest<FavoriteDto[]>("/users/me/favorites", { query: { page, limit: 100 } });
  const first = await load(1);
  const pages = [first];
  for (let page = 2; page <= (first.meta?.totalPages ?? 1); page++) pages.push(await load(page));
  return pages.flatMap((page) => page.data.map((favorite) => toBook(favorite.book)));
}

/** PUT /users/me/favorites/{bookId} */
export function addToWishlist(bookId: string) {
  return api.put<unknown>(`/users/me/favorites/${bookId}`);
}

/** DELETE /users/me/favorites/{bookId} */
export function removeFromWishlist(bookId: string) {
  return api.delete<unknown>(`/users/me/favorites/${bookId}`);
}
