import { 
    getMoviesData, saveMovies, getCategoriesData, 
    getUsers, saveUsers, getWatchlists, saveWatchlists, 
    getHistories, saveHistories 
} from './store.js';

// Helpers
const getUserId = (req) => {
    const auth = req.headers.authorization;
    if (auth && auth.startsWith('Bearer ')) {
        return auth.split(' ')[1];
    }
    return null;
};

const getMovieMap = () => {
    return getMoviesData().reduce((acc, m) => {
        acc[m.id] = m;
        return acc;
    }, {});
};

// ── Auth ─────────────────────────────────────────────────────────
export const login = (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

    const users = getUsers();
    const user = users.find(u => u.email === email && u.password === password);
    
    if (!user) {
        return res.status(401).json({ error: 'Invalid email or password' });
    }

    res.json({ success: true, message: 'Login successful', data: { id: user.id, name: user.name, email: user.email, role: user.role } });
};

export const register = (req, res) => {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'All fields required' });

    const users = getUsers();
    if (users.find(u => u.email === email)) {
        return res.status(409).json({ error: 'Email already registered' });
    }

    const role = email === 'admin@streamflix.com' ? 'admin' : 'user';
    const newUser = { id: `user_${Date.now()}`, name, email, password, role };
    
    users.push(newUser);
    saveUsers(users);

    res.json({ success: true, message: 'Account created', data: { id: newUser.id, name, email, role } });
};

export const me = (req, res) => {
    const userId = getUserId(req);
    const users = getUsers();
    const user = users.find(u => u.id === userId);
    
    if (!user) return res.status(401).json({ error: 'Not authenticated' });
    res.json({ success: true, data: { id: user.id, name: user.name, email: user.email, role: user.role } });
};

// ── Movies ───────────────────────────────────────────────────────
export const getMovies = (req, res) => {
    const movies = getMoviesData();
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const perPage = Math.min(50, Math.max(1, parseInt(req.query.per_page) || 20));
    const genre = req.query.genre;

    let filtered = movies;
    if (genre) {
        filtered = filtered.filter(m => m.genre.map(g => g.toLowerCase()).includes(genre.toLowerCase()));
    }

    const total = filtered.length;
    const offset = (page - 1) * perPage;
    const paged = filtered.slice(offset, offset + perPage);

    res.json({
        success: true,
        data: paged,
        pagination: { page, per_page: perPage, total, total_pages: Math.ceil(total / perPage) }
    });
};

export const getMovie = (req, res) => {
    const id = parseInt(req.params.id);
    const movies = getMoviesData();
    const movie = movies.find(m => m.id === id);

    if (!movie) return res.status(404).json({ error: 'Movie not found' });

    const similar = movies
        .filter(m => m.id !== movie.id && m.genre.some(g => movie.genre.includes(g)))
        .slice(0, 4);

    res.json({ success: true, data: movie, similar });
};

export const getCategories = (req, res) => {
    const categories = getCategoriesData();
    const movieMap = getMovieMap();

    const result = categories.map(cat => ({
        ...cat,
        movies: cat.movies.map(id => movieMap[id]).filter(Boolean)
    }));
    res.json({ success: true, data: result });
};

export const searchMovies = (req, res) => {
    const query = (req.query.q || '').trim();
    const genre = (req.query.genre || '').trim();
    if (!query && !genre) return res.json({ success: true, data: [], count: 0 });

    const movies = getMoviesData();
    let results = [];

    movies.forEach(movie => {
        let score = 0;
        if (query) {
            const q = query.toLowerCase();
            const titleLower = movie.title.toLowerCase();
            if (titleLower.includes(q)) score += titleLower.indexOf(q) === 0 ? 20 : 10;
            movie.genre.forEach(g => { if (g.toLowerCase().includes(q)) score += 6; });
            if (movie.description.toLowerCase().includes(q)) score += 3;
            if (movie.tags) movie.tags.forEach(t => { if (t.toLowerCase().includes(q)) score += 2; });
        }
        if (genre) {
            if (movie.genre.some(g => g.toLowerCase() === genre.toLowerCase())) score += 5;
        }
        if (score > 0) results.push({ ...movie, _score: score });
    });

    results.sort((a, b) => b._score - a._score);
    results = results.map(({ _score, ...rest }) => rest);

    res.json({ success: true, query, genre, data: results, count: results.length });
};

// ── Watchlist ────────────────────────────────────────────────────
export const getWatchlist = (req, res) => {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const watchlists = getWatchlists();
    const myIds = watchlists[userId] || [];
    const movieMap = getMovieMap();
    const result = myIds.map(id => movieMap[id]).filter(Boolean);

    res.json({ success: true, data: result, count: result.length });
};

export const addToWatchlist = (req, res) => {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const movieId = parseInt(req.body.movie_id);
    if (!movieId) return res.status(400).json({ error: 'movie_id required' });

    const watchlists = getWatchlists();
    if (!watchlists[userId]) watchlists[userId] = [];
    
    if (!watchlists[userId].includes(movieId)) {
        watchlists[userId].push(movieId);
        saveWatchlists(watchlists);
        res.json({ success: true, message: 'Added', movie_id: movieId, count: watchlists[userId].length });
    } else {
        res.json({ success: true, message: 'Already in watchlist', movie_id: movieId, count: watchlists[userId].length });
    }
};

export const removeFromWatchlist = (req, res) => {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const movieId = parseInt(req.params.id);
    const watchlists = getWatchlists();
    
    if (watchlists[userId]) {
        watchlists[userId] = watchlists[userId].filter(id => id !== movieId);
        saveWatchlists(watchlists);
    }
    res.json({ success: true, message: 'Removed' });
};

// ── History ──────────────────────────────────────────────────────
export const getHistory = (req, res) => {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const histories = getHistories();
    const myIds = histories[userId] || [];
    const movieMap = getMovieMap();
    const result = myIds.map(id => movieMap[id]).filter(Boolean);

    res.json({ success: true, data: result });
};

export const addToHistory = (req, res) => {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const movieId = parseInt(req.body.movie_id);
    if (!movieId) return res.status(400).json({ error: 'movie_id required' });

    const histories = getHistories();
    if (!histories[userId]) histories[userId] = [];
    
    // Remove if already exists so we can push it to the end (most recent)
    histories[userId] = histories[userId].filter(id => id !== movieId);
    histories[userId].push(movieId);
    
    saveHistories(histories);
    res.json({ success: true, message: 'Added to history' });
};

// ── Admin ────────────────────────────────────────────────────────
export const getAdminUsers = (req, res) => {
    const userId = getUserId(req);
    const user = getUsers().find(u => u.id === userId);
    if (!user || user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });

    const safeUsers = getUsers().map(u => ({ id: u.id, name: u.name, email: u.email, role: u.role }));
    res.json({ success: true, data: safeUsers });
};

export const addAdminMovie = (req, res) => {
    const userId = getUserId(req);
    const user = getUsers().find(u => u.id === userId);
    if (!user || user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });

    const movies = getMoviesData();
    const newMovie = { ...req.body };
    
    if (!newMovie.title) return res.status(400).json({ error: 'Title required' });
    
    newMovie.id = Math.max(...movies.map(m => m.id), 0) + 1;
    movies.push(newMovie);
    saveMovies(movies);

    res.json({ success: true, data: newMovie });
};

// ── Health ───────────────────────────────────────────────────────
export const getHealth = (req, res) => {
    res.json({ status: 'ok', node: process.version, time: new Date().toISOString() });
};
