import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { createGateway } from './server/fb.js'
import { mountLive } from './server/live.js'

export default defineConfig(({ mode }) => {
  const fb = mode !== 'demo'
  function mount(server) {
    const gateway = createGateway(loadEnv('fb', process.cwd(), 'FB_'))
    server.middlewares.use(gateway)
    mountLive(server.httpServer, gateway.livePage)
  }
  return {
    plugins: [vue(), fb && { name: 'fb-read-api', configureServer: mount, configurePreviewServer: mount }],
    base: './',
    server: { port: fb ? 5190 : 5173, ...(fb && {host: '127.0.0.1', cors: false}) },
    preview: fb ? {host: '127.0.0.1', cors: false} : {},
    build: { outDir: fb ? 'dist' : 'dist-demo' },
  }
})
