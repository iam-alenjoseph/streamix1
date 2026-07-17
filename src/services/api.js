/**
 * API client — connects the React frontend to the Express backend.
 */

const API_BASE = '/streamflix/api';

async function apiFetch(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  
  // Get token from localStorage
  const token = localStorage.getItem('streamflix_token');
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) {
      headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const res = await fetch(url, { headers, ...options });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  } catch (err) {
    console.error(`[API] ${options.method || 'GET'} ${url}:`, err.message);
    throw err;
  }
}

// ── Movies ────────────────────────────────────────────────────────
export const moviesApi = {
  getCategories: () => apiFetch('/movies/categories'),
  getMovie: (id) => apiFetch(`/movies/${id}`),
  getAll: (genre) => apiFetch(`/movies${genre ? `?genre=${encodeURIComponent(genre)}` : ''}`),
};

// ── Search ────────────────────────────────────────────────────────
export const searchApi = {
  search: (query, genre = '') =>
    apiFetch(`/search?q=${encodeURIComponent(query)}&genre=${encodeURIComponent(genre)}`),
};

// ── Watchlist ─────────────────────────────────────────────────────
export const watchlistApi = {
  get: () => apiFetch('/watchlist'),
  add: (movieId) => apiFetch('/watchlist', { method: 'POST', body: JSON.stringify({ movie_id: movieId }) }),
  remove: (movieId) => apiFetch(`/watchlist/${movieId}`, { method: 'DELETE' }),
};

// ── History ───────────────────────────────────────────────────────
export const historyApi = {
  get: () => apiFetch('/history'),
  add: (movieId) => apiFetch('/history', { method: 'POST', body: JSON.stringify({ movie_id: movieId }) }),
};

// ── Auth ──────────────────────────────────────────────────────────
export const authApi = {
  me: () => apiFetch('/auth/me'),
  login: (email, password) => apiFetch('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (name, email, password) => apiFetch('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) }),
  logout: () => {
      localStorage.removeItem('streamflix_token');
      return apiFetch('/auth/logout', { method: 'POST' });
  },
};

// ── Admin ─────────────────────────────────────────────────────────
export const adminApi = {
  getUsers: () => apiFetch('/admin/users'),
  addMovie: (movieData) => apiFetch('/admin/movies', { method: 'POST', body: JSON.stringify(movieData) }),
};

export const tmdbApi = {
  popular: (page = 1) => apiFetch(`/tmdb?path=popular&page=${page}`),
  search: (query) => apiFetch(`/tmdb?q=${encodeURIComponent(query)}`),
  trending: () => apiFetch('/tmdb?path=trending'),
  movie: (id) => apiFetch(`/tmdb/${id}`),
};

export const healthApi = {
  check: () => apiFetch('/health'),
};
