import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { filesApi } from './server.ts'

// Backoffice local: edita public/puzzles.json y public/schedule.json. No se publica con el juego.
export default defineConfig({
  root: import.meta.dirname,
  publicDir: '../public', // catalog.json
  plugins: [react(), filesApi()],
  server: { port: 5174, host: '127.0.0.1', open: true },
})
