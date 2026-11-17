// Detalle de un juego: datos de IGDB, tu biblioteca, tu valoración y las reseñas de la comunidad.
import * as API from '../api/endpoints';
import { emptyState, errorBox, errorMessage, loading, toast } from '../components/feedback';
import { cover } from '../components/gameCard';
import { starInput, stars } from '../components/rating';
import { statusBadge, statusSelect } from '../components/status';
import { formatDate, h, yearOf } from '../dom';
import type { Params } from '../router';
import type { IgdbGame, LibraryEntry, Rating, Status } from '../types';

export async function gameDetailView(page: HTMLElement, params: Params): Promise<void> {
  const igdbId = Number(params.igdbId);
  page.replaceChildren(loading());

  let game: IgdbGame;
  let entry: LibraryEntry | undefined;
  let myRating: Rating | undefined;
  try {
    const [detail, library, ratings] = await Promise.all([
      API.getIgdbGame(igdbId),
      API.getLibrary(),
      API.getMyRatings(),
    ]);
    game = detail;
    entry = library.find((e) => e.game.igdb_id === igdbId);
    myRating = ratings.find((r) => r.game.igdb_id === igdbId);
  } catch (err) {
    page.replaceChildren(errorBox(err));
    return;
  }

  // Tras cualquier cambio, se vuelve a dibujar la vista con los datos actualizados
  const refresh = () => gameDetailView(page, params);

  // Si el juego aún no está en nuestra BD (local_id null), nadie lo ha valorado todavía
  const localId = entry?.game.id ?? myRating?.game.id ?? game.local_id ?? null;

  page.replaceChildren(
    h('div', { class: 'detail' },
      cover(game, 'detail__cover'),
      h('div', { class: 'detail__main' },
        h('h1', null, game.title, ' ', h('span', { class: 'muted' }, yearOf(game.release_date))),
        h('div', { class: 'chips' }, game.genres.map((g) => h('span', { class: 'chip' }, g.name))),
        game.rating !== null
          ? h('p', { class: 'muted' }, `IGDB: ${game.rating}/100 (${game.rating_count ?? 0} valoraciones)`)
          : null,
        h('p', { class: 'detail__description' }, game.description ?? 'Sin descripción disponible.'),
        game.platforms.length
          ? h('p', { class: 'muted small' }, 'Plataformas: ', game.platforms.map((p) => p.name).join(', '))
          : null,
      ),
      h('aside', { class: 'detail__side' },
        libraryPanel(game, entry, refresh),
        ratingPanel(game, myRating, refresh),
      ),
    ),
    communityRatings(localId),
  );
}

function libraryPanel(game: IgdbGame, entry: LibraryEntry | undefined, refresh: () => void): HTMLElement {
  if (!entry) {
    let chosen: Status = 'WISHLIST';
    const select = statusSelect(chosen, (s) => (chosen = s));
    const add = h('button', {
      class: 'btn btn--primary btn--block',
      onclick: async () => {
        add.disabled = true;
        try {
          await API.addToLibrary(game.igdb_id, chosen);
          toast('Añadido a tu biblioteca');
          refresh();
        } catch (err) {
          toast(errorMessage(err), 'error');
          add.disabled = false;
        }
      },
    }, 'Añadir a mi biblioteca');
    return h('div', { class: 'panel' }, h('h3', null, 'Mi biblioteca'), select, add);
  }

  const update = async (changes: { status?: Status; favourite?: boolean }) => {
    try {
      await API.updateLibraryEntry(entry.id, changes);
      toast('Biblioteca actualizada');
      refresh();
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  };

  return h('div', { class: 'panel' },
    h('h3', null, 'Mi biblioteca ', statusBadge(entry.status)),
    statusSelect(entry.status, (status) => update({ status })),
    h('button', {
      class: `btn btn--block ${entry.favourite ? 'btn--fav' : ''}`,
      onclick: () => update({ favourite: !entry.favourite }),
    }, entry.favourite ? '★ Favorito' : '☆ Marcar como favorito'),
    entry.completed_at ? h('p', { class: 'muted small' }, `Completado el ${formatDate(entry.completed_at)}`) : null,
    h('button', {
      class: 'btn btn--danger btn--block',
      onclick: async () => {
        if (!confirm(`¿Quitar "${game.title}" de tu biblioteca?`)) return;
        try {
          await API.removeFromLibrary(entry.id);
          toast('Quitado de tu biblioteca');
          refresh();
        } catch (err) {
          toast(errorMessage(err), 'error');
        }
      },
    }, 'Quitar de la biblioteca'),
  );
}

function ratingPanel(game: IgdbGame, rating: Rating | undefined, refresh: () => void): HTMLElement {
  const score = starInput(rating?.score ?? 3);
  const review = h('textarea', {
    class: 'input', rows: 4, maxlength: '5000', placeholder: 'Escribe una reseña (opcional)…',
  });
  review.value = rating?.review ?? '';

  const save = h('button', {
    class: 'btn btn--primary btn--block',
    onclick: async () => {
      save.disabled = true;
      const text = review.value.trim() || null;
      try {
        if (rating) await API.updateRating(rating.id, score.getValue(), text);
        else await API.createRating(game.igdb_id, score.getValue(), text);
        toast('Valoración guardada');
        refresh();
      } catch (err) {
        toast(errorMessage(err), 'error');
        save.disabled = false;
      }
    },
  }, rating ? 'Actualizar valoración' : 'Guardar valoración');

  return h('div', { class: 'panel' },
    h('h3', null, 'Mi valoración'),
    score.element,
    review,
    save,
    rating
      ? h('button', {
          class: 'btn btn--ghost btn--block',
          onclick: async () => {
            if (!confirm('¿Borrar tu valoración?')) return;
            try {
              await API.deleteRating(rating.id);
              toast('Valoración borrada');
              refresh();
            } catch (err) {
              toast(errorMessage(err), 'error');
            }
          },
        }, 'Borrar valoración')
      : null,
  );
}

function communityRatings(localId: number | null): HTMLElement {
  const section = h('section', { class: 'section' }, h('h2', null, 'Reseñas de la comunidad'));
  if (localId === null) {
    section.append(emptyState('Todavía no hay reseñas', 'Sé el primero en valorar este juego.'));
    return section;
  }

  const list = h('div', null, loading());
  section.append(list);
  API.getGameRatings(localId)
    .then((data) => {
      if (data.count === 0) {
        list.replaceChildren(emptyState('Todavía no hay reseñas', 'Sé el primero en valorar este juego.'));
        return;
      }
      list.replaceChildren(
        h('p', { class: 'muted' }, `Media: ${data.average?.toFixed(1)} / 5 · ${data.count} valoraciones`),
        ...data.ratings.map((r) =>
          h('article', { class: 'review' },
            h('div', { class: 'review__head' }, h('strong', null, r.username), stars(r.score),
              h('span', { class: 'muted small' }, formatDate(r.created_at))),
            r.review ? h('p', null, r.review) : null,
          ),
        ),
      );
    })
    .catch((err: unknown) => list.replaceChildren(errorBox(err)));
  return section;
}
