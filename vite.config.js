import { defineConfig } from 'vite'

// Served by Caddy at /seenfromabove, so the built files need that prefix. `bun run dev` stays at the root.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/seenfromabove/' : '/',
  server: { host: '127.0.0.1', port: 8137, strictPort: true },
  preview: { host: '127.0.0.1', port: 8138, strictPort: true },
  worker: { format: 'es' },
}))
