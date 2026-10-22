export const AUTH_COOKIE = "cnw_token";

export function signIn(token = "demo-session") {
  document.cookie = `${AUTH_COOKIE}=${token}; path=/; max-age=${60 * 60 * 24 * 7}; samesite=lax`;
}

export function signOut() {
  document.cookie = `${AUTH_COOKIE}=; path=/; max-age=0`;
}
