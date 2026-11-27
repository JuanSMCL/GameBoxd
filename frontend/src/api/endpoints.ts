// Una función por endpoint del Gateway. Las vistas usan SOLO estas funciones,
// nunca fetch directamente: si cambia una URL, se cambia en un único sitio.
import type {
  GameRatings, IgdbGame, LibraryEntry, LocalGameListItem, Named, Page, Rating, RecommendationResponse,
  Stats, Status, TokenResponse, User,
} from '../../../../Downloads/fase7-recomendaciones/GameBoxd/frontend/src/types';
import { api } from './client';

// ---------- Auth ----------
export const register = (username: string, email: string, password: string) =>
  api<User>('/auth/register', { method: 'POST', body: { username, email, password } });

// El login de FastAPI es un formulario, no JSON
export const login = (username: string, password: string) =>
  api<TokenResponse>('/auth/login', { method: 'POST', body: new URLSearchParams({ username, password }) });

export const getMe = () => api<User>('/users/me');

// ---------- Juegos ----------
export const searchGames = (q: string) => api<IgdbGame[]>(`/games/search?q=${encodeURIComponent(q)}&limit=24`);

export const getIgdbGame = (igdbId: number) => api<IgdbGame>(`/games/igdb/${igdbId}`);

export const getPopularGames = (pageSize = 18) =>
  api<Page<LocalGameListItem>>(`/games?sort=popular&page_size=${pageSize}`);

export const getGenres = () => api<Named[]>('/games/genres');

export const getGameRatings = (localGameId: number) => api<GameRatings>(`/games/${localGameId}/ratings`);

// ---------- Biblioteca ----------
export const getLibrary = (filters: { status?: Status; favourite?: boolean } = {}) => {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.favourite !== undefined) params.set('favourite', String(filters.favourite));
  const query = params.toString();
  return api<LibraryEntry[]>(`/library${query ? `?${query}` : ''}`);
};

// Con igdb_id: el Gateway importa el juego antes de añadirlo
export const addToLibrary = (igdbId: number, status: Status) =>
  api<LibraryEntry>('/library', { method: 'POST', body: { igdb_id: igdbId, status } });

export const updateLibraryEntry = (id: number, changes: { status?: Status; favourite?: boolean }) =>
  api<LibraryEntry>(`/library/${id}`, { method: 'PATCH', body: changes });

export const removeFromLibrary = (id: number) => api<void>(`/library/${id}`, { method: 'DELETE' });

// ---------- Valoraciones ----------
export const getMyRatings = () => api<Rating[]>('/ratings/me');

export const createRating = (igdbId: number, score: number, review: string | null) =>
  api<Rating>('/ratings', { method: 'POST', body: { igdb_id: igdbId, score, review } });

export const updateRating = (id: number, score: number, review: string | null) =>
  api<Rating>(`/ratings/${id}`, { method: 'PATCH', body: { score, review } });

export const deleteRating = (id: number) => api<void>(`/ratings/${id}`, { method: 'DELETE' });

// ---------- Estadísticas ----------
export const getStats = () => api<Stats>('/stats/me');

// ---------- Recomendaciones ----------
// refresh = true: pide unas nuevas en lugar de las guardadas en caché
export const getRecommendations = (refresh = false) =>
  api<RecommendationResponse>(`/recommendations${refresh ? '?refresh=1' : ''}`);
