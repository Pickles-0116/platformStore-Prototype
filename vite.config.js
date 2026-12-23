import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'

const repository = process.env.GITHUB_REPOSITORY?.split('/')[1]
const pagesBase = process.env.GITHUB_ACTIONS === 'true' && repository ? `/${repository}/` : '/'

export default defineConfig({
  base: pagesBase,
  plugins: [vue()],
  build: {
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        pc: resolve(import.meta.dirname, 'pc.html'),
        pda: resolve(import.meta.dirname, 'pda.html'),
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
})
