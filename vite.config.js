import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { createGateway } from './server/fb.js'

export default defineConfig(({ mode }) => {
  const fb = mode === 'fb'
  function mount(server) {
    server.middlewares.use(createGateway(loadEnv(mode, process.cwd(), 'FB_')))
  }
  return {
    plugins: [vue(), fb && { name: 'fb-read-api', configureServer: mount, configurePreviewServer: mount }],
    base: './',
    server: { port: fb ? 5190 : 5173, ...(fb && {host: '127.0.0.1', cors: false}) },
    preview: fb ? {host: '127.0.0.1', cors: false} : {},
    build: fb ? {outDir: 'dist-fb'} : {},
  }
})
