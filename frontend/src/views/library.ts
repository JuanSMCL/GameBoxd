// Mi biblioteca: filtros por estado y favoritos, cambiar estado, favorito y quitar.
import * as API from '../api/endpoints';
import { emptyState, errorBox, errorMessage, loading, toast } from '../components/feedback';
import { cover } from '../components/gameCard';
import { STATUS_LABELS, STATUSES, statusSelect } from '../components/status';
import { formatDate, h } from '../dom';
import type { Params } from '../router';
import type { LibraryEntry, Status } from '../types';

export async function libraryView(page: HTMLElement, params: Params): Promise<void> {
  const status = STATUSES.includes(params.status as Status) ? (params.status as Status) : undefined;
  const onlyFavourites = params.fav === '1';

  // Pestañas de filtro: son enlaces, así cada filtro tiene su propia URL
  const tab = (label: string, href: string, active: boolean) =>
    h('a', { class: `tab ${active ? 'tab--active' : ''}`, href }, label);
  const tabs = h('nav', { class: 'tabs' },
    tab('Todos', '#/library', !status && !onlyFavourites),
    STATUSES.map((s) => tab(STATUS_LABELS[s], `#/library?status=${s}`, status === s)),
    tab('★ Favoritos', '#/library?fav=1', onlyFavourites),
  );

  const list = h('div', null, loading());
  page.append(h('header', { class: 'page-header' }, h('h1', null, 'Mi biblioteca')), tabs, list);

  let entries: LibraryEntry[];
  try {
    entries = await API.getLibrary({ status, favourite: onlyFavourites ? true : undefined });
  } catch (err) {
    list.replaceChildren(errorBox(err));
    return;
  }

  if (entries.length === 0) {
    list.replaceChildren(
      emptyState('No hay juegos aquí', 'Busca juegos y añádelos a tu biblioteca.',
        h('a', { class: 'btn btn--primary', href: '#/search' }, 'Buscar juegos')),
    );
    return;
  }

  // Tras un cambio se vuelve a cargar la lista (p. ej. un juego que pasa a "Completado"
  // debe desaparecer si estás viendo el filtro "Jugando")
  const reload = () => {
    page.replaceChildren();
    void libraryView(page, params);
  };
  list.replaceChildren(h('div', { class: 'library-list' }, entries.map((e) => libraryRow(e, reload))));
}

function libraryRow(entry: LibraryEntry, reload: () => void): HTMLElement {
  const update = async (changes: { status?: Status; favourite?: boolean }) => {
    try {
      await API.updateLibraryEntry(entry.id, changes);
      toast('Biblioteca actualizada');
      reload();
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  };

  return h('article', { class: 'library-row' },
    h('a', { href: `#/game/${entry.game.igdb_id}` }, cover(entry.game, 'library-row__cover')),
    h('div', { class: 'library-row__info' },
      h('a', { class: 'library-row__title', href: `#/game/${entry.game.igdb_id}` }, entry.game.title),
      h('span', { class: 'muted small' },
        entry.completed_at ? `Completado el ${formatDate(entry.completed_at)}` : `Añadido el ${formatDate(entry.date_added)}`),
    ),
    h('div', { class: 'library-row__actions' },
      statusSelect(entry.status, (status) => update({ status })),
      h('button', {
        class: `icon-btn ${entry.favourite ? 'icon-btn--on' : ''}`,
        title: entry.favourite ? 'Quitar de favoritos' : 'Marcar como favorito',
        'aria-pressed': String(entry.favourite),
        onclick: () => update({ favourite: !entry.favourite }),
      }, entry.favourite ? '★' : '☆'),
      h('button', {
        class: 'icon-btn',
        title: 'Quitar de la biblioteca',
        onclick: async () => {
          if (!confirm(`¿Quitar "${entry.game.title}" de tu biblioteca?`)) return;
          try {
            await API.removeFromLibrary(entry.id);
            toast('Quitado de tu biblioteca');
            reload();
          } catch (err) {
            toast(errorMessage(err), 'error');
          }
        },
      }, '✕'),
    ),
  );
}
