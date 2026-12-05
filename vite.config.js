import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// VITE_TB_PROXY=true: saat `npm run dev`, permintaan /api diteruskan lewat Vite
// ke server ThingsBoard. Berguna kalau browser menolak karena CORS.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxy =
    env.VITE_TB_PROXY === 'true' && env.VITE_TB_URL
      ? { '/api': { target: env.VITE_TB_URL, changeOrigin: true, secure: true } }
      : undefined
  return {
    plugins: [react(), tailwindcss()],
    server: { proxy },
  }
})
