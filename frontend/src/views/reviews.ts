// Mis reseñas: todas mis valoraciones, con edición y borrado.
import * as API from '../api/endpoints';
import { emptyState, errorBox, errorMessage, loading, toast } from '../components/feedback';
import { cover } from '../components/gameCard';
import { starInput, stars } from '../components/rating';
import { formatDate, h } from '../dom';
import type { Rating } from '../types';

export async function reviewsView(page: HTMLElement): Promise<void> {
  const list = h('div', null, loading());
  page.append(h('header', { class: 'page-header' }, h('h1', null, 'Mis reseñas')), list);

  let ratings: Rating[];
  try {
    ratings = await API.getMyRatings();
  } catch (err) {
    list.replaceChildren(errorBox(err));
    return;
  }

  if (ratings.length === 0) {
    list.replaceChildren(emptyState('Aún no has valorado ningún juego',
      'Abre cualquier juego y dale una puntuación.',
      h('a', { class: 'btn btn--primary', href: '#/search' }, 'Buscar juegos')));
    return;
  }

  const reload = () => {
    page.replaceChildren();
    void reviewsView(page);
  };
  list.replaceChildren(...ratings.map((r) => reviewCard(r, reload)));
}

function reviewCard(rating: Rating, reload: () => void): HTMLElement {
  const body = h('div', { class: 'review-card__body' });

  const showRead = () => {
    body.replaceChildren(
      h('div', { class: 'review__head' }, stars(rating.score), h('span', { class: 'muted small' }, formatDate(rating.updated_at))),
      rating.review ? h('p', null, rating.review) : h('p', { class: 'muted' }, 'Sin reseña escrita.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn btn--small', onclick: showEdit }, 'Editar'),
        h('button', {
          class: 'btn btn--small btn--ghost',
          onclick: async () => {
            if (!confirm(`¿Borrar tu valoración de "${rating.game.title}"?`)) return;
            try {
              await API.deleteRating(rating.id);
              toast('Valoración borrada');
              reload();
            } catch (err) {
              toast(errorMessage(err), 'error');
            }
          },
        }, 'Borrar'),
      ),
    );
  };

  function showEdit(): void {
    const score = starInput(rating.score);
    const text = h('textarea', { class: 'input', rows: 4, maxlength: '5000' });
    text.value = rating.review ?? '';
    body.replaceChildren(
      score.element,
      text,
      h('div', { class: 'row' },
        h('button', {
          class: 'btn btn--small btn--primary',
          onclick: async () => {
            try {
              await API.updateRating(rating.id, score.getValue(), text.value.trim() || null);
              toast('Valoración actualizada');
              reload();
            } catch (err) {
              toast(errorMessage(err), 'error');
            }
          },
        }, 'Guardar'),
        h('button', { class: 'btn btn--small btn--ghost', onclick: showRead }, 'Cancelar'),
      ),
    );
  }

  showRead();
  return h('article', { class: 'review-card' },
    h('a', { href: `#/game/${rating.game.igdb_id}` }, cover(rating.game, 'review-card__cover')),
    h('div', null, h('a', { class: 'review-card__title', href: `#/game/${rating.game.igdb_id}` }, rating.game.title), body),
  );
}
