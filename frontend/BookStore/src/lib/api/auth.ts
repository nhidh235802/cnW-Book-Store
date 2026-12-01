// Auth module, called from client components. Successful sign-in stores the token pair in
// cookies and merges the guest cart into the user's cart.
import { REFRESH_COOKIE, clearSession, readCookie, saveSession } from "@/lib/auth/session";
import { api, getCartToken, setCartToken } from "./browser";
import type { AuthResultDto, TokenPairDto, UserProfileDto } from "./dto";

/** POST /cart/merge — moves the guest cart (X-Cart-Token) into the signed-in user's cart. */
async function mergeGuestCart() {
  const cartToken = getCartToken();
  if (!cartToken) return;
  try {
    await api.post("/cart/merge", { cartToken });
  } finally {
    setCartToken(undefined);
  }
}

async function startSession(tokens: TokenPairDto, remember: boolean) {
  saveSession(tokens, remember);
  try {
    await mergeGuestCart();
  } catch {
    // Merge failures must not block sign-in; the guest token is dropped either way.
  }
}

export type LoginResult = { status: "signed-in" } | { status: "2fa"; twoFactorToken: string };

/** POST /auth/login */
export async function login(email: string, password: string, rememberMe: boolean): Promise<LoginResult> {
  const data = await api.post<AuthResultDto>("/auth/login", { email, password, rememberMe });
  if (data.requires2FA && data.twoFactorToken) return { status: "2fa", twoFactorToken: data.twoFactorToken };
  await startSession(data, rememberMe);
  return { status: "signed-in" };
}

/** POST /auth/2fa/verify */
export async function verifyTwoFactor(twoFactorToken: string, code: string, rememberMe: boolean) {
  const data = await api.post<{ user: UserProfileDto; accessToken: string; refreshToken: string; expiresIn?: number }>(
    "/auth/2fa/verify",
    { twoFactorToken, code },
  );
  await startSession({ ...data, expiresIn: data.expiresIn ?? 3600 }, rememberMe);
}

export interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

/** POST /auth/register */
export async function register(input: RegisterInput) {
  return api.post<{ message: string }>("/auth/register", input);
}

/** POST /auth/verify-otp */
export function verifyEmail(email: string, otp: string) {
  return api.post<AuthResultDto>("/auth/verify-otp", { email, otp });
}

/** POST /auth/resend-otp */
export function resendEmailOtp(email: string) {
  return api.post<{ message: string }>("/auth/resend-otp", { email });
}

/** POST /auth/logout — the local session is cleared even if the request fails. */
export async function logout() {
  const refreshToken = readCookie(REFRESH_COOKIE);
  try {
    if (refreshToken) await api.post("/auth/logout", { refreshToken });
  } catch {
    // The token may already be revoked or expired; signing out locally is what matters.
  } finally {
    clearSession();
  }
}

/** POST /auth/forgot-password */
export function requestPasswordReset(email: string) {
  return api.post<{ message: string }>("/auth/forgot-password", { email });
}

/** GET /auth/reset-password/validate */
export function validateResetToken(token: string) {
  return api.get<{ valid: boolean; email: string }>("/auth/reset-password/validate", { token });
}

/** POST /auth/reset-password */
export function resetPassword(token: string, newPassword: string, confirmPassword: string) {
  return api.post<{ message: string }>("/auth/reset-password", { token, newPassword, confirmPassword });
}
