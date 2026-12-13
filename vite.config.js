import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { attachRooms } from './server/rooms.js'

// Rooms also work under `npm run dev` and `npm run preview`, on the same port as the page.
const rooms = () => ({
  name: 'tahi-rooms',
  configureServer(server) {
    if (server.httpServer) attachRooms(server.httpServer)
  },
  configurePreviewServer(server) {
    if (server.httpServer) attachRooms(server.httpServer)
  },
})

// base: './' lets the build run from any static host or sub-folder.
export default defineConfig({
  base: './',
  plugins: [react(), rooms()],
  server: { host: true },
  preview: { host: true },
})
