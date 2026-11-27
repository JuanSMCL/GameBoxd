// "Para ti": recomendaciones personalizadas con la razón de cada una.
import * as API from '../api/endpoints';
import { emptyState, errorBox, loading } from '../components/feedback';
import { cover } from '../components/gameCard';
import { h, yearOf } from '../dom';
import type { Recommendation, RecommendationResponse } from '../../../../Downloads/fase7-recomendaciones/GameBoxd/frontend/src/types';

function sourceText(data: RecommendationResponse): string {
  const genres = data.top_genres.map((g) => g.name).join(', ');
  switch (data.source) {
    case 'llm':
      return `Seleccionadas con IA a partir de tus gustos (${genres}).`;
    case 'basic':
      return `Basadas en tus géneros favoritos: ${genres}.`;
    default:
      return 'Todavía no conocemos tus gustos: añade y valora juegos. Mientras tanto, estos son los más populares.';
  }
}

function recommendationCard(rec: Recommendation): HTMLElement {
  return h('article', { class: 'reco' },
    h('a', { href: `#/game/${rec.igdb_id}` }, cover(rec, 'reco__cover')),
    h('div', { class: 'reco__body' },
      h('a', { class: 'reco__title', href: `#/game/${rec.igdb_id}` }, rec.title),
      h('span', { class: 'muted small' },
        [yearOf(rec.release_date), rec.rating !== null ? `IGDB ${rec.rating}/100` : ''].filter(Boolean).join(' · ')),
      h('div', { class: 'chips' }, rec.genres.slice(0, 3).map((g) => h('span', { class: 'chip' }, g))),
      h('p', { class: 'reco__reason' }, rec.reason),
    ),
  );
}

export async function recommendationsView(page: HTMLElement): Promise<void> {
  const subtitle = h('p', { class: 'muted' }, '');
  const content = h('div', null, loading('Buscando juegos para ti…'));

  const load = async (refresh: boolean): Promise<void> => {
    refreshButton.disabled = true;
    content.replaceChildren(loading(refresh ? 'Generando nuevas recomendaciones…' : 'Buscando juegos para ti…'));
    try {
      const data = await API.getRecommendations(refresh);
      subtitle.textContent = sourceText(data);
      content.replaceChildren(
        data.recommendations.length
          ? h('div', { class: 'reco-grid' }, data.recommendations.map(recommendationCard))
          : emptyState('Sin recomendaciones por ahora',
              'Ejecuta "npm run seed:popular" en el Game Service o añade más juegos a tu biblioteca.'),
      );
    } catch (err) {
      content.replaceChildren(errorBox(err));
    } finally {
      refreshButton.disabled = false;
    }
  };

  const refreshButton = h('button', { class: 'btn btn--small', onclick: () => void load(true) }, '↻ Nuevas recomendaciones');

  page.append(
    h('header', { class: 'page-header page-header--row' },
      h('div', null, h('h1', null, 'Para ti'), subtitle),
      refreshButton,
    ),
    content,
  );
  await load(false);
}
