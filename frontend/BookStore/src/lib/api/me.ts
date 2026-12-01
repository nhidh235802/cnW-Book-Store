// Account mutations and wishlist calls made from client components (User role).
import type { Book } from "@/types/book";
import type { Cart } from "@/types/order";
import { api } from "./browser";
import type { AddressDto, CartDto, PaymentMethodDto, UserProfileDto, WishlistItemDto } from "./dto";
import { toBook, toCart } from "./mappers";

/** PATCH /me */
export function updateProfile(input: { fullName?: string; displayName?: string; phone?: string }) {
  return api.patch<UserProfileDto>("/me", input);
}

/** POST /me/change-password */
export function changePassword(currentPassword: string, newPassword: string, confirmPassword: string) {
  return api.post<{ message: string }>("/me/change-password", { currentPassword, newPassword, confirmPassword });
}

export interface AddressInput {
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  ward?: string;
  district?: string;
  city: string;
  state?: string | null;
  postalCode: string;
  country: string;
  handlingNote?: string | null;
  isDefault?: boolean;
}

/** POST /me/addresses */
export function createAddress(input: AddressInput) {
  return api.post<AddressDto>("/me/addresses", input);
}

/** POST /me/addresses/{id}/set-default */
export function setDefaultAddress(id: string) {
  return api.post<AddressDto>(`/me/addresses/${id}/set-default`);
}

/** DELETE /me/addresses/{id} */
export function deleteAddress(id: string) {
  return api.delete<void>(`/me/addresses/${id}`);
}

/** POST /me/payment-methods/{id}/set-default */
export function setDefaultPaymentMethod(id: string) {
  return api.post<PaymentMethodDto>(`/me/payment-methods/${id}/set-default`);
}

/** DELETE /me/payment-methods/{id} */
export function deletePaymentMethod(id: string) {
  return api.delete<void>(`/me/payment-methods/${id}`);
}

// ---- Wishlist --------------------------------------------------------------

export interface WishlistEntry {
  book: Book;
  note?: string;
  addedAt: string;
}

/** GET /me/wishlist (largest page the API allows). */
export async function fetchWishlist(): Promise<WishlistEntry[]> {
  const items = await api.get<WishlistItemDto[]>("/me/wishlist", { filter: "all", sort: "added_desc", limit: 50 });
  return items.map((item) => ({
    book: { ...toBook(item.book), ...(item.stockStatus && { stockStatus: item.stockStatus }) },
    note: item.note ?? undefined,
    addedAt: item.addedAt,
  }));
}

/** POST /me/wishlist */
export function addToWishlist(bookId: string) {
  return api.post<WishlistItemDto>("/me/wishlist", { bookId });
}

/** DELETE /me/wishlist/{bookId} */
export function removeFromWishlist(bookId: string) {
  return api.delete<void>(`/me/wishlist/${bookId}`);
}

/** POST /me/wishlist/{bookId}/move-to-cart */
export async function moveWishlistItemToCart(bookId: string, quantity = 1): Promise<Cart> {
  return toCart(await api.post<CartDto>(`/me/wishlist/${bookId}/move-to-cart`, { quantity }));
}
