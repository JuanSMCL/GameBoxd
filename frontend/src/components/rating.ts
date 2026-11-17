// Estrellas: mostrar una puntuación (0.5-5) y elegir una nueva.
import { h } from '../dom';

/** "★★★★½" para 4.5 */
export function starsText(score: number): string {
  const full = Math.floor(score);
  return '★'.repeat(full) + (score % 1 ? '½' : '');
}

export function stars(score: number): HTMLElement {
  return h('span', { class: 'stars', title: `${score} de 5`, 'aria-label': `${score} de 5 estrellas` }, starsText(score));
}

/**
 * Selector de puntuación de 0.5 a 5 en saltos de 0.5 (igual que valida el backend).
 * Devuelve el elemento y una función para leer el valor elegido.
 */
export function starInput(initial = 3): { element: HTMLElement; getValue: () => number } {
  const output = h('span', { class: 'stars stars--big' }, starsText(initial));
  const range = h('input', {
    type: 'range', min: '0.5', max: '5', step: '0.5', value: String(initial),
    'aria-label': 'Puntuación',
    oninput: () => {
      output.textContent = starsText(Number(range.value));
      label.textContent = `${Number(range.value).toFixed(1)} / 5`;
    },
  });
  const label = h('span', { class: 'muted' }, `${initial.toFixed(1)} / 5`);
  return {
    element: h('div', { class: 'star-input' }, output, range, label),
    getValue: () => Number(range.value),
  };
}
