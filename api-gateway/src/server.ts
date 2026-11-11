// Punto de entrada: arranca el Gateway.
//   Desarrollo: npm run dev
//   Producción: npm run build && npm start
import { createApp } from './app.js';
import { config } from './config.js';

createApp().listen(config.port, () => {
  console.log(`API Gateway escuchando en http://localhost:${config.port}`);
  console.log(`  -> User & Library Service: ${config.userServiceUrl}`);
  console.log(`  -> Game Service:           ${config.gameServiceUrl}`);
});
