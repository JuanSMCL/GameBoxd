// Pool de conexiones a PostgreSQL. Las tablas las crean los scripts SQL de db/init/.
import { Pool, types } from 'pg';
import { config } from './config.js';

// DATE -> texto 'YYYY-MM-DD' (si no, pg lo convierte en Date con zona horaria y puede cambiar el día)
types.setTypeParser(1082, (value) => value);
// BIGINT -> number (por defecto pg lo devuelve como texto; nuestros ids caben de sobra en un number)
types.setTypeParser(20, (value) => Number.parseInt(value, 10));

export const pool = new Pool({ connectionString: config.databaseUrl });
