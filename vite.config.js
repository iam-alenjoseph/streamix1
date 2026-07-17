import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // When building for XAMPP, set base to the subfolder name
  base: '/streamix1/',
  server: {
    host: '0.0.0.0',
    proxy: {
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
