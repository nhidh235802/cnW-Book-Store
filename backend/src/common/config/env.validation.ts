const REQUIRED = [
  'DATABASE_URL',
  'REDIS_URL',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'BREVO_API_KEY',
  'BREVO_SENDER_EMAIL',
] as const;

const readTrimmed = (value: unknown) =>
  typeof value === 'string' ? value.trim() : '';

// Báo rõ tên biến còn thiếu hoặc sai định dạng ngay khi khởi động thay vì lỗi khó hiểu về sau.
export function validateEnv(config: Record<string, unknown>) {
  const missing = REQUIRED.filter((key) => !readTrimmed(config[key]));
  if (missing.length) {
    throw new Error(
      `Thiếu biến môi trường trong .env: ${missing.join(', ')} (xem .env.example)`,
    );
  }

  const brevoApiKey = readTrimmed(config.BREVO_API_KEY);
  if (brevoApiKey.startsWith('xsmtpsib-')) {
    throw new Error(
      'BREVO_API_KEY đang là SMTP key (xsmtpsib-...). Hãy dùng Brevo REST API v3 key (xkeysib-...).',
    );
  }

  const senderEmail = readTrimmed(config.BREVO_SENDER_EMAIL);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderEmail)) {
    throw new Error(
      `BREVO_SENDER_EMAIL không hợp lệ: "${senderEmail}"`,
    );
  }

  return config;
}
