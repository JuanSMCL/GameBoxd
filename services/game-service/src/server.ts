// Punto de entrada: arranca el servidor.
import { createApp } from './app.js';
import { config } from './config.js';

createApp().listen(config.port, () => {
  console.log(`Game Service escuchando en http://localhost:${config.port}`);
});
