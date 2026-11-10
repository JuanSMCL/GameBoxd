// Punto de entrada: arranca el servidor.
//   Desarrollo: npm run dev   (se reinicia solo al guardar)
//   Producción: npm run build && npm start
import { createApp } from './app.js';
import { config } from './config.js';

createApp().listen(config.port, () => {
  console.log(`Game Service escuchando en http://localhost:${config.port}`);
});
