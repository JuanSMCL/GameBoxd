// Precarga MANUAL de los juegos más populares de IGDB en la base de datos.
//
//   npm run seed:popular          -> 300 juegos
//   npm run seed:popular -- 500   -> 500 juegos (máximo 2000)
//
// No se ejecuta al arrancar el servicio: se lanza a mano cuando quieras tener
// contenido en la pantalla de inicio. Se puede repetir sin problema: los juegos
// que ya existen se actualizan (mismo upsertGame que usa /games/import).
import { pool } from '../db.js';
import { upsertGame } from '../repositories/games.js';
import { fetchPopularFromIgdb } from '../services/catalog.js';

const IGDB_PAGE_SIZE = 500; // máximo que permite IGDB por petición
const total = Number(process.argv[2] ?? 300);

async function main(): Promise<void> {
  if (!Number.isInteger(total) || total < 1 || total > 2000) {
    throw new Error('El número de juegos debe ser un entero entre 1 y 2000');
  }
  console.log(`Descargando los ${total} juegos más populares de IGDB...`);

  let saved = 0;
  for (let offset = 0; offset < total; offset += IGDB_PAGE_SIZE) {
    const games = await fetchPopularFromIgdb(Math.min(IGDB_PAGE_SIZE, total - offset), offset);
    if (games.length === 0) break;

    for (const game of games) {
      await upsertGame(game);
      saved++;
      if (saved % 50 === 0) console.log(`  ${saved}/${total}`);
    }
    // Pausa entre peticiones para respetar el límite de IGDB
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  console.log(`Listo: ${saved} juegos guardados o actualizados.`);
}

main()
  .catch((err: unknown) => {
    console.error('Error en seed:popular:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
