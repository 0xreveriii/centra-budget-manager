import path from 'node:path'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const englishData = () => readFileSync(path.resolve(__dirname, 'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'))
export default defineConfig({
  envDir: '..',
  build: {
    rollupOptions: {
      // Keep the auth SDK cacheable across changes to application routes.
      output: { manualChunks: { 'neon-auth': ['@neondatabase/auth'] } },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  plugins: [
    react(),
    {
      name: 'centra-receipt-language',
      // Tesseract requests this exact filename from the worker.
      configureServer(server) {
        server.middlewares.use('/ocr/eng.traineddata.gz', (_req, res) => {
          res.setHeader('Content-Type', 'application/octet-stream')
          res.end(englishData())
        })
      },
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'ocr/eng.traineddata.gz', source: englishData() })
      },
    },
  ],
  server: {
    proxy: {
      // Proxy /api requests to the deployed Vercel backend for local dev
      '/api': {
        target: 'https://centra-budget.vercel.app',
        changeOrigin: true,
        secure: true,
      },
    },
  },
})

