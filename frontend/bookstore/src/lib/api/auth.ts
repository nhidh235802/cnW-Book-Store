// Auth module, called from client components. Sign-in goes through our own /session routes, which
// keep the tokens in cookies; the guest cart is then merged into the user's cart.
import { notifySessionChange } from "@/lib/auth/session";
import { newUuid } from "@/lib/utils/uuid";
import { api, browserRequest, getCartToken, setCartToken } from "./browser";
import { ApiError, sendRequest } from "./client";

/** POST /cart/merge — moves the guest cart (X-Cart-Token) into the signed-in user's cart. */
async function mergeGuestCart() {
  const cartToken = getCartToken();
  if (!cartToken) return;
  try {
    await browserRequest("/cart/merge", {
      method: "POST",
      body: {},
      headers: { "X-Cart-Token": cartToken, "Idempotency-Key": newUuid() },
    });
    setCartToken(undefined);
  } catch (error) {
    // Merge failures must not block sign-in. A rejected token (expired, already merged) is useless.
    if (error instanceof ApiError && error.status < 500) setCartToken(undefined);
  }
}

async function startSession(path: "/login" | "/verify-email", body: Record<string, unknown>) {
  await sendRequest("/session", path, { method: "POST", body });
  await mergeGuestCart();
  notifySessionChange();
}

/** POST /auth/login. Throws ApiError with code EMAIL_NOT_VERIFIED when the OTP step is still due. */
export function login(email: string, password: string, remember: boolean) {
  return startSession("/login", { email, password, remember });
}

/** POST /auth/verify-otp — also signs the user in. */
export function verifyEmail(email: string, otp: string) {
  return startSession("/verify-email", { email, otp });
}

export interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

/** POST /auth/register */
export function register(input: RegisterInput) {
  return api.post<{ message: string }>("/auth/register", input);
}

/** POST /auth/resend-otp */
export function resendEmailOtp(email: string) {
  return api.post<{ message: string }>("/auth/resend-otp", { email });
}

/** POST /auth/logout */
export async function logout() {
  await fetch("/session/logout", { method: "POST" });
  notifySessionChange();
}

/** POST /auth/forgot-password — emails a six-digit code. */
export function requestPasswordReset(email: string) {
  return api.post<{ message: string }>("/auth/forgot-password", { email });
}

/** POST /auth/reset-password */
export function resetPassword(email: string, otp: string, newPassword: string) {
  return api.post<{ message: string }>("/auth/reset-password", { email, otp, newPassword });
}

/** POST /auth/change-password — the backend revokes every session, so the user must sign in again. */
export async function changePassword(oldPassword: string, newPassword: string) {
  await api.post<{ message: string }>("/auth/change-password", { oldPassword, newPassword });
  await logout();
}
