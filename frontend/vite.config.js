import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // Local dev only: send /api calls to the uvicorn backend on port 8000.
    // The standalone backend serves its routes without the /api prefix,
    // so strip it here. Production on Vercel does not use this file's proxy.
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})
