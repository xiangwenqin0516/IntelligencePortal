import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    host: '0.0.0.0',  // 允许局域网访问（Windows 防火墙需放行）
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
})
