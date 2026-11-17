// Estadísticas: números principales y gráficos de barras hechos solo con HTML y CSS.
import * as API from '../api/endpoints';
import { emptyState, errorBox, loading } from '../components/feedback';
import { STATUS_LABELS, STATUSES } from '../components/status';
import { h } from '../dom';
import type { NameCount } from '../types';

function statCard(value: string | number, label: string): HTMLElement {
  return h('div', { class: 'stat-card' }, h('strong', null, String(value)), h('span', null, label));
}

/** Barras horizontales: la más alta ocupa el 100 % del ancho y el resto, en proporción. */
function barChart(title: string, rows: NameCount[], emptyText: string): HTMLElement {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return h('section', { class: 'panel chart' },
    h('h3', null, title),
    rows.length === 0
      ? h('p', { class: 'muted' }, emptyText)
      : h('ul', { class: 'bars' }, rows.map((r) =>
          h('li', { class: 'bars__row' },
            h('span', { class: 'bars__label', title: r.name }, r.name),
            h('span', { class: 'bars__track' },
              h('span', { class: 'bars__fill', style: `width: ${(r.count / max) * 100}%` })),
            h('span', { class: 'bars__value' }, String(r.count)),
          ))),
  );
}

function monthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number);
  return new Date(year, m - 1, 1).toLocaleDateString('es-ES', { month: 'short', year: 'numeric' });
}

export async function statsView(page: HTMLElement): Promise<void> {
  const content = h('div', null, loading());
  page.append(h('header', { class: 'page-header' }, h('h1', null, 'Estadísticas')), content);

  try {
    const s = await API.getStats();
    if (s.total_games === 0) {
      content.replaceChildren(emptyState('Todavía no hay datos',
        'Añade juegos a tu biblioteca para ver tus estadísticas.',
        h('a', { class: 'btn btn--primary', href: '#/search' }, 'Buscar juegos')));
      return;
    }

    const completedPct = Math.round((s.by_status.COMPLETED / s.total_games) * 100);
    content.replaceChildren(
      h('div', { class: 'stat-row' },
        statCard(s.total_games, 'juegos'),
        statCard(`${completedPct}%`, 'completados'),
        statCard(s.favourites, 'favoritos'),
        statCard(s.average_score !== null ? s.average_score.toFixed(1) : '—', `media (${s.ratings_count} valoraciones)`),
      ),
      h('div', { class: 'chart-grid' },
        barChart('Por estado', STATUSES.map((st) => ({ name: STATUS_LABELS[st], count: s.by_status[st] })), ''),
        barChart('Géneros más jugados', s.top_genres, 'Juega o completa algún juego para ver tus géneros.'),
        barChart('Por plataforma', s.by_platform, 'Sin datos de plataforma.'),
        barChart('Completados por mes',
          s.completed_per_month.map((m) => ({ name: monthLabel(m.month), count: m.count })),
          'Aún no has completado ningún juego.'),
      ),
    );
  } catch (err) {
    content.replaceChildren(errorBox(err));
  }
}
