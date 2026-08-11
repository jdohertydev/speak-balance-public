import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const zoomDevelopmentHost = process.env.SPEAKBALANCE_ZOOM_DEV_HOST

export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: zoomDevelopmentHost ? [zoomDevelopmentHost] : [],
    headers: {
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "connect-src 'self' ws: wss: https://*.zoom.us https://*.zoom.com",
        "frame-ancestors 'self' https://*.zoom.us https://*.zoom.com",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; '),
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    },
  },
})
