const REQUIRED = [
  'DATABASE_URL',
  'REDIS_URL',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'MAIL_HOST',
  'MAIL_USER',
  'MAIL_PASS',
  'MAIL_FROM',
] as const;

// Báo rõ tên biến còn thiếu ngay khi khởi động thay vì lỗi khó hiểu về sau.
export function validateEnv(config: Record<string, unknown>) {
  const missing = REQUIRED.filter((key) => !config[key]);
  if (missing.length) {
    throw new Error(
      `Thiếu biến môi trường trong .env: ${missing.join(', ')} (xem .env.example)`,
    );
  }
  return config;
}
