import express from 'express';
import cors from 'cors';
import {
    getMovies,
    getMovie,
    getCategories,
    searchMovies,
    getWatchlist,
    addToWatchlist,
    removeFromWatchlist,
    getHistory,
    addToHistory,
    login,
    register,
    me,
    getAdminUsers,
    addAdminMovie,
    getHealth
} from './routes.js';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

// Routes
const router = express.Router();

router.get('/movies', getMovies);
router.get('/movies/categories', getCategories);
router.get('/movies/:id', getMovie);

router.get('/search', searchMovies);

router.get('/watchlist', getWatchlist);
router.post('/watchlist', addToWatchlist);
router.delete('/watchlist/:id', removeFromWatchlist);

router.get('/history', getHistory);
router.post('/history', addToHistory);

router.post('/auth/login', login);
router.post('/auth/register', register);
router.post('/auth/logout', (req, res) => res.json({ success: true, message: 'Logged out' }));
router.get('/auth/me', me);

router.get('/admin/users', getAdminUsers);
router.post('/admin/movies', addAdminMovie);

router.get('/tmdb/:id', (req, res) => {
    res.json({ success: true, data: {} });
});

router.get('/health', getHealth);

// The frontend proxies /streamflix/api to the backend
app.use('/streamflix/api', router);

app.listen(PORT, () => {
    console.log(`🎬 StreamFlix Express API is running on http://localhost:${PORT}`);
});
