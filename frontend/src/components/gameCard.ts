// Tarjeta de juego (portada + título + año). Al pulsarla se abre el detalle.
import { h, yearOf } from '../dom';

export interface CardGame {
  igdb_id: number;
  title: string;
  cover_url: string | null;
  release_date: string | null;
}

export function cover(game: CardGame, className = 'cover'): HTMLElement {
  if (game.cover_url) {
    return h('img', { class: className, src: game.cover_url, alt: `Portada de ${game.title}`, loading: 'lazy' });
  }
  // Sin portada: un recuadro con el título
  return h('div', { class: `${className} cover--empty` }, game.title);
}

export function gameCard(game: CardGame, footer?: Node): HTMLElement {
  return h(
    'article',
    { class: 'game-card' },
    h(
      'a',
      { href: `#/game/${game.igdb_id}`, class: 'game-card__link', title: game.title },
      cover(game),
      h('div', { class: 'game-card__info' },
        h('span', { class: 'game-card__title' }, game.title),
        h('span', { class: 'game-card__year' }, yearOf(game.release_date)),
      ),
    ),
    footer ?? null,
  );
}

export function gameGrid(games: CardGame[], footer?: (game: CardGame) => Node): HTMLElement {
  return h('div', { class: 'game-grid' }, games.map((g) => gameCard(g, footer?.(g))));
}
