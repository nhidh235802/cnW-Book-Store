import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// Jest không chạy được các gói @nestjs/* v12 (chỉ ESM); vitest + swc giữ nguyên decorator metadata cho DI.
export default defineConfig({
  test: { include: ['src/**/*.spec.ts'], globals: true, environment: 'node' },
  plugins: [swc.vite({ module: { type: 'es6' } })],
});
