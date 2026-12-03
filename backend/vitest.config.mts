import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// Jest không chạy được các gói @nestjs/* v12 (chỉ ESM); vitest + swc giữ nguyên decorator metadata cho DI.
export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts'],
    globals: true,
    environment: 'node',
    // Các integration spec dùng chung một DB cục bộ và TRUNCATE nó trước mỗi test → không chạy song song giữa các file.
    fileParallelism: !process.env.ADMIN_TEST_DATABASE_URL,
  },
  plugins: [swc.vite({ module: { type: 'es6' } })],
});
