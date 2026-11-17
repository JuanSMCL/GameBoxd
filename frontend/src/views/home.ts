// Inicio (Dashboard): resumen, lo que estás jugando y juegos populares.
import * as API from '../api/endpoints';
import { getCurrentUser } from '../auth';
import { emptyState, errorBox, loading } from '../components/feedback';
import { gameGrid } from '../components/gameCard';
import { h } from '../dom';

function statCard(value: string | number, label: string): HTMLElement {
  return h('div', { class: 'stat-card' }, h('strong', null, String(value)), h('span', null, label));
}

export async function homeView(page: HTMLElement): Promise<void> {
  const user = getCurrentUser();
  const summary = h('div', { class: 'stat-row' }, loading());
  const playing = h('div', null, loading());
  const popular = h('div', null, loading());

  page.append(
    h('header', { class: 'page-header' },
      h('h1', null, `Hola${user ? `, ${user.username}` : ''}`),
      h('p', { class: 'muted' }, 'Esto es lo que está pasando en tu biblioteca.'),
    ),
    summary,
    h('section', { class: 'section' }, h('h2', null, 'Jugando ahora'), playing),
    h('section', { class: 'section' }, h('h2', null, 'Populares en GameBoxd'), popular),
  );

  // Las tres cargas van en paralelo; si una falla, las demás se muestran igual
  const [stats, nowPlaying, popularGames] = await Promise.allSettled([
    API.getStats(),
    API.getLibrary({ status: 'PLAYING' }),
    API.getPopularGames(18),
  ]);

  if (stats.status === 'fulfilled') {
    const s = stats.value;
    summary.replaceChildren(
      statCard(s.total_games, 'juegos en tu biblioteca'),
      statCard(s.by_status.PLAYING, 'jugando'),
      statCard(s.by_status.COMPLETED, 'completados'),
      statCard(s.average_score !== null ? s.average_score.toFixed(1) : '—', 'puntuación media'),
    );
  } else {
    summary.replaceChildren(errorBox(stats.reason));
  }

  if (nowPlaying.status === 'fulfilled') {
    playing.replaceChildren(
      nowPlaying.value.length
        ? gameGrid(nowPlaying.value.map((e) => e.game))
        : emptyState('No estás jugando nada', 'Busca un juego y márcalo como "Jugando".',
            h('a', { class: 'btn', href: '#/search' }, 'Buscar juegos')),
    );
  } else {
    playing.replaceChildren(errorBox(nowPlaying.reason));
  }

  if (popularGames.status === 'fulfilled') {
    popular.replaceChildren(
      popularGames.value.items.length
        ? gameGrid(popularGames.value.items)
        : emptyState('Aún no hay juegos en el catálogo',
            'Ejecuta "npm run seed:popular" en el Game Service para precargar los más populares.'),
    );
  } else {
    popular.replaceChildren(errorBox(popularGames.reason));
  }
}
