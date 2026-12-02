/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Recharts alone is ~500 kB minified; acceptable for a prototype (see README shortcuts).
  build: { chunkSizeWarningLimit: 800 },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/main.tsx', 'src/test/**', 'src/**/*.test.{ts,tsx}'],
      thresholds: {
        'src/features/metrics/*.ts': { lines: 80, functions: 80, branches: 80, statements: 80 },
        'src/features/storage/*.ts': { lines: 80, functions: 80, branches: 80, statements: 80 },
      },
    },
  },
})
