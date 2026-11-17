// Estados de la biblioteca: textos en español y selector.
import { h } from '../dom';
import type { Status } from '../types';

export const STATUS_LABELS: Record<Status, string> = {
  WISHLIST: 'Quiero jugarlo',
  PLAYING: 'Jugando',
  COMPLETED: 'Completado',
  DROPPED: 'Abandonado',
};

export const STATUSES = Object.keys(STATUS_LABELS) as Status[];

export function statusBadge(status: Status): HTMLElement {
  return h('span', { class: `badge badge--${status.toLowerCase()}` }, STATUS_LABELS[status]);
}

export function statusSelect(current: Status, onChange: (status: Status) => void): HTMLSelectElement {
  const select = h(
    'select',
    { class: 'select', 'aria-label': 'Estado', onchange: () => onChange(select.value as Status) },
    STATUSES.map((s) => h('option', { value: s, selected: s === current }, STATUS_LABELS[s])),
  );
  return select;
}
