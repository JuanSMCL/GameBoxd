// Buscador de juegos (IGDB a través del Gateway).
import * as API from '../api/endpoints';
import { emptyState, errorBox, loading } from '../components/feedback';
import { gameGrid } from '../components/gameCard';
import { debounce, h } from '../dom';
import type { Params } from '../router';

export function searchView(page: HTMLElement, params: Params): void {
  const results = h('div');
  let lastQuery = ''; // para ignorar respuestas de búsquedas antiguas que lleguen tarde

  const runSearch = async (raw: string): Promise<void> => {
    const q = raw.trim();
    lastQuery = q;
    // Guardamos la búsqueda en la URL sin disparar el router (replaceState no lanza hashchange):
    // así al volver atrás desde un juego se recupera la búsqueda.
    history.replaceState(null, '', q ? `#/search?q=${encodeURIComponent(q)}` : '#/search');

    if (q.length < 2) {
      results.replaceChildren(emptyState('Busca cualquier juego', 'Escribe al menos 2 letras: título, saga…'));
      return;
    }
    results.replaceChildren(loading('Buscando en IGDB…'));
    try {
      const games = await API.searchGames(q);
      if (q !== lastQuery) return;
      results.replaceChildren(
        games.length ? gameGrid(games) : emptyState('Sin resultados', `No hemos encontrado nada para "${q}".`),
      );
    } catch (err) {
      if (q === lastQuery) results.replaceChildren(errorBox(err));
    }
  };

  // Espera 350 ms sin teclear antes de buscar: menos peticiones a IGDB
  const debounced = debounce(runSearch, 350);
  const input = h('input', {
    class: 'input input--search',
    type: 'search',
    placeholder: 'Buscar juegos…',
    value: params.q ?? '',
    'aria-label': 'Buscar juegos',
    oninput: () => debounced(input.value),
  });

  page.append(
    h('header', { class: 'page-header' }, h('h1', null, 'Buscar'), input),
    results,
  );
  input.focus();
  void runSearch(params.q ?? '');
}
