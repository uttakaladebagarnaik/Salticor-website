import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/react-router')) return 'routing'
          if (id.includes('/node_modules/react-dom') || id.includes('/node_modules/react/') || id.includes('/node_modules/scheduler/')) return 'react'
          if (id.includes('/node_modules/framer-motion')) return 'motion'
          if (id.includes('/node_modules/@supabase/')) return 'supabase'
          if (id.includes('/node_modules/qrcode')) return 'qr'
          if (id.includes('/node_modules/lucide-react')) return 'icons'
        },
      },
    },
  },
})
