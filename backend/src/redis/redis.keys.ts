// Mọi khóa Redis nằm ở đây để các module không đặt trùng hoặc lệch tên.
export type OtpPurpose = 'verify_email' | 'reset_password';

export const RedisKeys = {
  guestCheckout: (hash: string) => `cart:checkout:${hash}`,
  guestCart: (hash: string) => `cart:guest:${hash}`,
  pendingRegistration: (email: string) => `auth:pending:${email}`,
  otp: (purpose: OtpPurpose, email: string) => `otp:${purpose}:${email}`,
  otpCooldown: (purpose: OtpPurpose, email: string) =>
    `otp:cooldown:${purpose}:${email}`,
  otpRate: (purpose: OtpPurpose, email: string) =>
    `otp:rate:${purpose}:${email}`,
  refreshToken: (userId: string, jti: string) => `rt:${userId}:${jti}`,
  refreshTokenPattern: (userId: string) => `rt:${userId}:*`,
  accessBlacklist: (jti: string) => `bl:${jti}`,
  revokedBefore: (userId: string) => `revoked-before:${userId}`,
  loginFail: (email: string) => `login:fail:${email}`,
  loginLock: (email: string) => `login:lock:${email}`,
  settings: () => 'cache:settings',
  report: (name: string, paramsHash: string) => `cache:report:${name}:${paramsHash}`,
} as const;
