import {
  CATEGORIES,
  getCategoryMovies,
  getHeroMovies,
  searchAvailableMovies,
  getMovieFullDetails,
  getTvFullDetails,
  getTvSeasonDetails,
} from './services/catalog.js';
import {
  getMovieServersWithStatus,
  getTvServersWithStatus,
  STREAMING_SERVERS,
} from './services/providers.js';

export const getHealth = (req, res) => {
  res.json({
    status: 'ok',
    app: 'Padam',
    servers: STREAMING_SERVERS.length,
    node: process.version,
    time: new Date().toISOString(),
  });
};

export const getCategoryList = (req, res) => {
  const list = CATEGORIES.map(({ id, title, group, showRank, description }) => ({
    id,
    title,
    group,
    showRank: Boolean(showRank),
    description: description || '',
  }));
  res.json({ success: true, data: list });
};

export const getRowMovies = async (req, res) => {
  try {
    const { id } = req.params;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const results = await getCategoryMovies(id, page);
    res.json({ success: true, category: id, results });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message, results: [] });
  }
};

export const getHero = async (req, res) => {
  try {
    const results = await getHeroMovies();
    res.json({ success: true, results });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message, results: [] });
  }
};

export const searchMovies = async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    const genre = (req.query.genre || '').trim();
    const lang = (req.query.lang || '').trim();
    const category = (req.query.category || '').trim();
    const type = (req.query.type || 'all').trim();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);

    let results = [];
    if (category && !q && !genre && !lang) {
      results = await getCategoryMovies(category, page);
    } else {
      results = await searchAvailableMovies({ q, genre, lang, type, page });
    }

    res.json({ success: true, results, count: results.length });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message, results: [] });
  }
};

export const getMovieDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const data = await getMovieFullDetails(id);
    res.json({ success: true, data });
  } catch (err) {
    res.status(404).json({ success: false, error: err.message });
  }
};

export const getMovieServers = async (req, res) => {
  try {
    const { id } = req.params;
    const imdbId = req.query.imdb || null;
    const servers = await getMovieServersWithStatus(id, imdbId);
    res.json({ success: true, servers });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message, servers: [] });
  }
};

export const getTvDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const season = Math.max(1, parseInt(req.query.season, 10) || 1);
    const episode = Math.max(1, parseInt(req.query.episode, 10) || 1);
    const data = await getTvFullDetails(id, season, episode);
    res.json({ success: true, data });
  } catch (err) {
    res.status(404).json({ success: false, error: err.message });
  }
};

export const getTvSeason = async (req, res) => {
  try {
    const { id, season } = req.params;
    const data = await getTvSeasonDetails(id, season);
    res.json({ success: true, data });
  } catch (err) {
    res.status(404).json({ success: false, error: err.message });
  }
};

export const getTvServers = async (req, res) => {
  try {
    const { id } = req.params;
    const season = Math.max(1, parseInt(req.query.season, 10) || 1);
    const episode = Math.max(1, parseInt(req.query.episode, 10) || 1);
    const servers = await getTvServersWithStatus(id, season, episode);
    res.json({ success: true, servers });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message, servers: [] });
  }
};
