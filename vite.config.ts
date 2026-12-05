import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: './', // rutas relativas: sirve en cualquier subcarpeta de GitHub Pages
  plugins: [react()],
})
