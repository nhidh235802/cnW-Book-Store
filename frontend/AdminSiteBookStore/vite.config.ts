import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv, type ProxyOptions } from 'vite'

/** Đường dẫn trình duyệt gọi – cùng origin nên cookie đăng nhập hoạt động, không cần CORS. */
const API_PREFIX = '/api/v1'

function apiProxy(apiUrl: string | undefined): Record<string, ProxyOptions> {
  if (!apiUrl) throw new Error('Missing API_URL in frontend/AdminSiteBookStore/.env (see .env.example)')
  const { origin, pathname } = new URL(apiUrl)
  const basePath = pathname.replace(/\/+$/, '')
  return {
    [API_PREFIX]: {
      target: origin,
      changeOrigin: true,
      rewrite: (path) => basePath + path.slice(API_PREFIX.length),
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  // Build không cần proxy: khi deploy, web server phải tự chuyển tiếp /api/v1 tới backend.
  const proxy = command === 'serve' ? apiProxy(loadEnv(mode, import.meta.dirname, 'API_').API_URL?.trim()) : undefined

  return {
    plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tailwindcss()],
    resolve: {
      // "@/..." trỏ tới src/ để tránh import kiểu "../../../"
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: { proxy },
    preview: { proxy },
  }
})
