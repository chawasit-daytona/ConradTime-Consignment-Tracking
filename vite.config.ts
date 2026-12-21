import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { trackingDevApi } from './server/dev.js'

export default defineConfig(({ mode }) => {
  // `npm run dev:api` sets VITE_TRACKING_API=http: the page talks to /api/tracking, served here by the BFF over stand-ins.
  const useApi = (process.env.VITE_TRACKING_API ?? loadEnv(mode, process.cwd(), 'VITE_').VITE_TRACKING_API) === 'http'
  return {
    plugins: [react(), tailwindcss(), ...(useApi ? [trackingDevApi()] : [])],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: { port: 5173, strictPort: true },
    preview: { port: 4173, strictPort: true },
  }
})
