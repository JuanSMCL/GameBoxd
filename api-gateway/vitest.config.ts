import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Los tests levantan servicios falsos en puertos aleatorios: no necesitan los reales
    env: {
      JWT_SECRET: 'test-secret',
    },
  },
});
