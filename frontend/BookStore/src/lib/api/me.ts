// Account mutations and wishlist calls made from client components (User role).
import type { Address, BankAccount } from "@/types/order";
import type { Book } from "@/types/book";
import { api, browserRequest } from "./browser";
import type { AddressDto, BankAccountDto, FavoriteDto, UserProfileDto } from "./dto";
import { toAddress, toBook } from "./mappers";

/** PATCH /users/me */
export function updateProfile(input: { fullName: string; phone: string | null }) {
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
