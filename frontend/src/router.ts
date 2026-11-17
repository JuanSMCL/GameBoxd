// Router de la SPA basado en el hash de la URL: #/library, #/game/1942, #/search?q=zelda
// Cambiar el hash NO recarga la página: solo se dibuja otra vista dentro de <main>.
import { isLoggedIn } from './auth';

export type Params = Record<string, string>;
export type View = (page: HTMLElement, params: Params) => void | Promise<void>;

interface Route {
  regex: RegExp;
  keys: string[];
  view: View;
  isPublic: boolean;
}

const routes: Route[] = [];
let outlet: HTMLElement;
let onRouteChange: (path: string) => void = () => {};

/** Registra una ruta. Los segmentos ":nombre" se convierten en parámetros. */
export function addRoute(pattern: string, view: View, options: { isPublic?: boolean } = {}): void {
  const keys: string[] = [];
  const source = pattern.replace(/:(\w+)/g, (_match, key: string) => {
    keys.push(key);
    return '([^/]+)';
  });
  routes.push({ regex: new RegExp(`^${source}$`), keys, view, isPublic: options.isPublic ?? false });
}

export function navigate(path: string): void {
  if (location.hash === `#${path}`) {
    void render(); // misma ruta: se vuelve a dibujar
  } else {
    location.hash = path;
  }
}

/** Ruta actual, sin el "#". */
export function currentPath(): string {
  return location.hash.slice(1) || '/';
}

async function render(): Promise<void> {
  const [path, queryString = ''] = currentPath().split('?');
  const params: Params = Object.fromEntries(new URLSearchParams(queryString));

  const match = routes
    .map((route) => ({ route, result: route.regex.exec(path) }))
    .find((m) => m.result !== null);

  if (!match) {
    navigate('/');
    return;
  }
  const { route, result } = match;
  route.keys.forEach((key, i) => (params[key] = decodeURIComponent(result![i + 1])));

  // Protección de rutas: sin sesión solo se puede ver login y registro
  if (!route.isPublic && !isLoggedIn()) {
    navigate(`/login?next=${encodeURIComponent(currentPath())}`);
    return;
  }
  if (route.isPublic && isLoggedIn()) {
    navigate('/');
    return;
  }

  // Cada vista se dibuja en un contenedor nuevo. Si el usuario cambia de página
  // mientras una vista sigue cargando datos, esa vista escribe en un contenedor
  // que ya no está en la página, y no estropea la nueva.
  const page = document.createElement('div');
  page.className = 'page';
  outlet.replaceChildren(page);
  window.scrollTo(0, 0);
  onRouteChange(path);
  await route.view(page, params);
}

export function startRouter(target: HTMLElement, onChange: (path: string) => void): void {
  outlet = target;
  onRouteChange = onChange;
  window.addEventListener('hashchange', () => void render());
  void render();
}
