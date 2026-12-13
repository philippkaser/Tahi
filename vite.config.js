import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' lets the build run from any static host or sub-folder (e.g. GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: true },
})
