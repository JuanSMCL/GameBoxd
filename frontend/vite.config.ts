import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    // En desarrollo, todo lo que empiece por /api se reenvía al API Gateway.
    // Así el frontend llama a "/api/..." sin escribir el host ni pelearse con CORS.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
