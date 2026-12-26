import express from 'express';
import cors from 'cors';
import {
  getHealth,
  getCategoryList,
  getRowMovies,
  getHero,
  searchMovies,
  getMovieDetails,
  getMovieServers,
  getTvDetails,
  getTvSeason,
  getTvServers,
} from './routes.js';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

const router = express.Router();

router.get('/health', getHealth);
router.get('/categories', getCategoryList);
router.get('/hero', getHero);
router.get('/row/:id', getRowMovies);
router.get('/search', searchMovies);
router.get('/movie/:id', getMovieDetails);
router.get('/movie/:id/servers', getMovieServers);
router.get('/tv/:id', getTvDetails);
router.get('/tv/:id/season/:season', getTvSeason);
router.get('/tv/:id/servers', getTvServers);

app.use('/api/padam', router);

// Only bind a port when running locally (Vercel invokes the exported app)
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Padam API running on http://localhost:${PORT}/api/padam`);
  });
}

export default app;
