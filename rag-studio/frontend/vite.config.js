import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The proxy forwards /api calls to Flask, so the browser sees one origin and no CORS trouble.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:5000' } },
})
