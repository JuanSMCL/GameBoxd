// Mensajes al usuario: cargando, errores, avisos y estados vacíos.
import { ApiError } from '../api/client';
import { h } from '../dom';

export function loading(text = 'Cargando…'): HTMLElement {
  return h('div', { class: 'loading', role: 'status' }, h('span', { class: 'spinner' }), text);
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Ha ocurrido un error inesperado';
}

/** Caja de error. Si es un error de validación, lista los campos que fallan. */
export function errorBox(err: unknown): HTMLElement {
  const details = err instanceof ApiError ? err.details : [];
  return h(
    'div',
    { class: 'alert alert--error', role: 'alert' },
    errorMessage(err),
    details.length ? h('ul', null, details.map((d) => h('li', null, `${d.field}: ${d.message}`))) : null,
  );
}

export function emptyState(title: string, text: string, action?: HTMLElement): HTMLElement {
  return h('div', { class: 'empty' }, h('h3', null, title), h('p', { class: 'muted' }, text), action ?? null);
}

/** Aviso flotante que desaparece solo. */
export function toast(message: string, type: 'ok' | 'error' = 'ok'): void {
  const el = h('div', { class: `toast toast--${type}`, role: 'status' }, message);
  document.body.append(el);
  window.setTimeout(() => el.classList.add('toast--hide'), 2500);
  window.setTimeout(() => el.remove(), 3000);
}
