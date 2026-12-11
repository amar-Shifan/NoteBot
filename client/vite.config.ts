import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    // Any request to /api goes to the Express server, so no CORS setup is needed
    proxy: { '/api': 'http://localhost:4000' },
  },
})
