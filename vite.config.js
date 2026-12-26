import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Use '/' on Vercel, '/streamix2/' on GitHub Pages
  base: process.env.VERCEL ? '/' : (process.env.VITE_BASE || '/streamix2/'),
  server: {
    host: '0.0.0.0',
    proxy: {
      // Proxy /api/padam/* requests to Express API server during dev
      '/api/padam': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      // Proxy /streamflix/api/* requests to Express backend during dev
      '/streamflix/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    // Clean output on each build
    emptyOutDir: true,
  },
})
