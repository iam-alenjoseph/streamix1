import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { get_all_movies, get_categories } from './data.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORAGE_DIR = path.join(__dirname, '..', 'storage');

if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
}

const parseJSON = (file, fallback) => {
    try {
        if (!fs.existsSync(file)) return fallback;
        const data = fs.readFileSync(file, 'utf8');
        return JSON.parse(data) || fallback;
    } catch {
        return fallback;
    }
};

const writeJSON = (file, data) => {
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
};

// Users
const USERS_FILE = path.join(STORAGE_DIR, 'users.json');
export const getUsers = () => parseJSON(USERS_FILE, []);
export const saveUsers = (users) => writeJSON(USERS_FILE, users);

// Watchlist (Format: { userId: [movieId] })
const WATCHLIST_FILE = path.join(STORAGE_DIR, 'watchlist.json');
export const getWatchlists = () => parseJSON(WATCHLIST_FILE, {});
export const saveWatchlists = (lists) => writeJSON(WATCHLIST_FILE, lists);

// History (Format: { userId: [movieId] })
const HISTORY_FILE = path.join(STORAGE_DIR, 'history.json');
export const getHistories = () => parseJSON(HISTORY_FILE, {});
export const saveHistories = (histories) => writeJSON(HISTORY_FILE, histories);

// Movies
const MOVIES_FILE = path.join(STORAGE_DIR, 'movies.json');
export const getMoviesData = () => {
    let movies = parseJSON(MOVIES_FILE, null);
    if (!movies) {
        movies = get_all_movies(); // initialize with defaults
        writeJSON(MOVIES_FILE, movies);
    }
    return movies;
};
export const saveMovies = (movies) => writeJSON(MOVIES_FILE, movies);

// Categories
export const getCategoriesData = () => get_categories();
