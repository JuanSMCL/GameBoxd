// Punto de entrada del frontend: dibuja la estructura (cabecera + contenido),
// registra las rutas y arranca el router.
import './styles.css';
import * as API from './api/endpoints';
import { clearSession, getCurrentUser, isLoggedIn, setCurrentUser } from './auth';
import { toast } from './components/feedback';
import { h } from './dom';
import { addRoute, navigate, startRouter } from './router';
import { loginView, registerView } from './views/auth';
import { gameDetailView } from './views/gameDetail';
import { homeView } from './views/home';
import { libraryView } from './views/library';
import { recommendationsView } from './views/recommendations';
import { reviewsView } from './views/reviews';
import { searchView } from './views/search';
import { statsView } from './views/stats';

// ---------- Rutas ----------
addRoute('/login', loginView, { isPublic: true });
addRoute('/register', registerView, { isPublic: true });
addRoute('/', homeView);
addRoute('/search', searchView);
addRoute('/game/:igdbId', gameDetailView);
addRoute('/library', libraryView);
addRoute('/reviews', reviewsView);
addRoute('/stats', statsView);
addRoute('/recommendations', recommendationsView);

// ---------- Estructura de la página ----------
const NAV_LINKS: [string, string][] = [
  ['/', 'Inicio'],
  ['/search', 'Buscar'],
  ['/recommendations', 'Para ti'],
  ['/library', 'Mi biblioteca'],
  ['/reviews', 'Mis reseñas'],
  ['/stats', 'Estadísticas'],
];

const navLinks = NAV_LINKS.map(([path, label]) => h('a', { class: 'nav__link', href: `#${path}`, 'data-path': path }, label));
const userName = h('span', { class: 'nav__user' });
const logoutButton = h('button', {
  class: 'btn btn--small btn--ghost',
  onclick: () => {
    clearSession();
    navigate('/login');
  },
}, 'Salir');

const header = h('header', { class: 'topbar' },
  h('a', { class: 'brand', href: '#/' }, 'Game', h('span', null, 'Boxd')),
  h('nav', { class: 'nav' }, navLinks),
  h('div', { class: 'topbar__user' }, userName, logoutButton),
);
const main = h('main', { class: 'container' });
document.querySelector<HTMLDivElement>('#app')!.append(header, main);

/** Se llama en cada cambio de ruta: muestra u oculta la cabecera y marca el enlace activo. */
function updateHeader(path: string): void {
  header.hidden = !isLoggedIn();
  userName.textContent = getCurrentUser()?.username ?? '';
  // Si hay sesión pero aún no tenemos los datos del usuario, se piden una vez
  if (isLoggedIn() && !getCurrentUser()) {
    API.getMe()
      .then((user) => {
        setCurrentUser(user);
        userName.textContent = user.username;
      })
      .catch(() => {});
  }
  const section = path === '/' ? '/' : `/${path.split('/')[1]}`;
  for (const link of navLinks) {
    link.classList.toggle('nav__link--active', link.dataset.path === section);
  }
}

// El cliente de la API lanza este evento cuando el token ha caducado
window.addEventListener('auth:expired', () => {
  toast('Tu sesión ha caducado. Vuelve a iniciar sesión.', 'error');
  navigate('/login');
});

// ---------- Arranque ----------
async function init(): Promise<void> {
  // Si hay un token guardado, recuperamos el usuario (y comprobamos que el token sigue valiendo)
  if (isLoggedIn()) {
    try {
      setCurrentUser(await API.getMe());
    } catch {
      // Si el token ha caducado (401), el cliente de la API ya ha cerrado la sesión.
      // Si el fallo es de red (Gateway apagado), se mantiene: cada vista mostrará el error.
    }
  }
  startRouter(main, updateHeader);
}

void init();
