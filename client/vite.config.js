import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  resolve: {
    // The hire is split by the same function in the browser preview and on the server.
    alias: { '@shared': fileURLToPath(new URL('../server/src/lib', import.meta.url)) },
  },
  server: { port: 3000, proxy: { '/api': 'http://localhost:5000' } },
  build: { chunkSizeWarningLimit: 1100 },
});
