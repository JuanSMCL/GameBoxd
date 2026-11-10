import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Valores de prueba: los tests NO llaman a IGDB ni a la base de datos real
    env: {
      DATABASE_URL: 'postgresql://test:test@localhost:5433/test',
      TWITCH_CLIENT_ID: 'test-client-id',
      TWITCH_CLIENT_SECRET: 'test-client-secret',
    },
  },
});
