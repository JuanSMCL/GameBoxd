// Sesión del usuario: el token JWT se guarda en localStorage para no perderlo al recargar.
import type { User } from './types';

const TOKEN_KEY = 'gameboxd_token';
let currentUser: User | null = null;

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null; // navegación privada estricta, etc.
  }
}

export function setToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* sin almacenamiento: la sesión durará hasta recargar */
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* nada que borrar */
  }
  currentUser = null;
}

export function isLoggedIn(): boolean {
  return getToken() !== null;
}

export function getCurrentUser(): User | null {
  return currentUser;
}

export function setCurrentUser(user: User | null): void {
  currentUser = user;
}
