// Pequeña utilidad para crear elementos HTML desde TypeScript.
//
//   h('a', { href: '#/library', class: 'nav-link' }, 'Mi biblioteca')
//   h('button', { onclick: () => guardar() }, 'Guardar')
//
// SEGURIDAD: los textos se insertan como nodos de texto (textContent), nunca como HTML.
// Así una reseña que contenga "<script>" se muestra como texto y no se ejecuta (XSS).
// Por eso en este proyecto NO se usa innerHTML con datos de la API.

type Child = Node | string | number | null | undefined | false;
type Attrs = Record<string, unknown>;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs | null = null,
  ...children: (Child | Child[])[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);

  for (const [key, value] of Object.entries(attrs ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') {
      el.className = String(value);
    } else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2), value as EventListener);
    } else if (value === true) {
      el.setAttribute(key, '');
    } else if (key in el && typeof value !== 'string') {
      (el as unknown as Record<string, unknown>)[key] = value; // p. ej. value numérico de un <input>
    } else {
      el.setAttribute(key, String(value));
    }
  }

  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : String(child));
  }
  return el;
}

/** Ejecuta fn como máximo una vez cada `ms` milisegundos de inactividad (para el buscador). */
export function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number): (...args: A) => void {
  let timer: number | undefined;
  return (...args: A) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), ms);
  };
}

export function formatDate(value: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function yearOf(value: string | null): string {
  return value ? value.slice(0, 4) : '';
}
