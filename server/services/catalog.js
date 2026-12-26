import {
  fetchWithTimeout,
  filterAvailableMovies,
  filterAvailableTvShows,
  getVidSrcIndexedMovies,
  refreshVidSrcIndex,
  getMovieServersWithStatus,
  getTvServersWithStatus,
} from './providers.js';

const TMDB_KEY = process.env.TMDB_API_KEY || '8265bd1679663a7ea12ac168da84d2e8';
const TMDB_BASE = 'https://api.tmdb.org/3';

// In-memory category/search cache (10 mins) + in-flight request deduplication
const responseCache = new Map();
const inFlightRequests = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;

function getCached(key) {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    responseCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key, data) {
  // Never cache empty arrays so transient upstream errors can recover immediately
  if (Array.isArray(data) && data.length === 0) return;
  responseCache.set(key, { data, ts: Date.now() });
}

async function runDeduplicated(key, fn) {
  const cached = getCached(key);
  if (cached) return cached;
  if (inFlightRequests.has(key)) return inFlightRequests.get(key);
  const promise = fn()
    .then((data) => {
      setCached(key, data);
      return data;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });
  inFlightRequests.set(key, promise);
  return promise;
}

export async function tmdbFetch(endpoint, params = {}) {
  const url = new URL(`${TMDB_BASE}${endpoint}`);
  url.searchParams.set('api_key', TMDB_KEY);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      url.searchParams.set(k, String(v));
    }
  });
  const res = await fetchWithTimeout(url.toString(), 6000);
  if (!res.ok) throw new Error(`TMDB HTTP ${res.status}`);
  return res.json();
}

const todayISO = () => new Date().toISOString().slice(0, 10);

// ── External Movie Listing APIs ───────────────────────────────────────────────

/**
 * 1. VidSrc Verified Latest Index -> enriched with TMDB metadata
 */
async function fetchVidSrcLatestCatalog(limit = 20) {
  await refreshVidSrcIndex();
  const indexed = getVidSrcIndexedMovies().slice(0, limit);
  const items = await Promise.all(
    indexed.map(async (entry) => {
      try {
        const d = await tmdbFetch(`/movie/${entry.tmdb_id}`);
        if (!d?.poster_path) return null;
        return {
          ...d,
          available_servers: ['vidsrc_me'],
          source_api: 'VidSrc Index',
        };
      } catch {
        return null;
      }
    })
  );
  return items.filter(Boolean);
}

/**
 * 2. 2Embed Trending API -> filtered by server availability
 */
async function fetch2EmbedTrendingCatalog(page = 1) {
  try {
    const res = await fetchWithTimeout(`https://api.2embed.cc/trending?page=${page}`, 5000);
    if (!res.ok) return [];
    const data = await res.json();
    const results = (data.results || []).map((m) => ({
      id: m.id,
      title: m.title || m.original_title,
      overview: m.overview,
      poster_path: m.poster_path,
      backdrop_path: m.backdrop_path,
      release_date: m.release_date,
      vote_average: m.vote_average,
      original_language: m.original_language,
      genre_ids: m.genre_ids || [],
      source_api: '2Embed API',
    }));
    return await filterAvailableMovies(results, 20);
  } catch {
    return [];
  }
}

/**
 * 3. Archive.org Malayalam Cinema Public API
 */
async function fetchArchiveMalayalamCatalog(limit = 20) {
  try {
    const q = 'mediatype:movies AND language:malayalam';
    const url =
      `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}` +
      `&fl[]=identifier,title,year,downloads,description&sort[]=downloads+desc&rows=${limit}&output=json`;
    const res = await fetchWithTimeout(url, 6000);
    if (!res.ok) return [];
    const data = await res.json();
    const docs = data?.response?.docs || [];
    return docs.map((doc) => ({
      id: `arch_${doc.identifier}`,
      title: doc.title || doc.identifier,
      overview: typeof doc.description === 'string' ? doc.description.slice(0, 260) : 'Malayalam film archived on Internet Archive.',
      poster_path: null,
      custom_poster: `https://archive.org/services/img/${doc.identifier}`,
      custom_backdrop: `https://archive.org/services/img/${doc.identifier}`,
      release_date: doc.year ? `${doc.year}-01-01` : '2000-01-01',
      vote_average: 0,
      original_language: 'ml',
      source_api: 'Archive.org Malayalam',
      available_servers: ['archive_org'],
      is_archive: true,
    }));
  } catch {
    return [];
  }
}

/**
 * 4. iTunes India Malayalam Film Discovery -> cross-referenced with TMDB & server availability
 */
async function fetchItunesMalayalamCatalog(term = 'malayalam movie') {
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=in&entity=movie&limit=25`;
    const res = await fetchWithTimeout(url, 5000);
    if (!res.ok) return [];
    const data = await res.json();
    const titles = [...new Set((data.results || []).map((r) => r.trackName).filter(Boolean))].slice(0, 15);
    const tmdbMatches = await Promise.all(
      titles.map(async (title) => {
        try {
          const clean = title.replace(/\s*\(\d{4}\)$/, '').trim();
          const sr = await tmdbFetch('/search/movie', { query: clean });
          return (sr.results || []).find((m) => m.original_language === 'ml') || sr.results?.[0] || null;
        } catch {
          return null;
        }
      })
    );
    const unique = [];
    const seen = new Set();
    for (const m of tmdbMatches) {
      if (m && !seen.has(m.id)) {
        seen.add(m.id);
        unique.push({ ...m, source_api: 'iTunes + TMDB' });
      }
    }
    return await filterAvailableMovies(unique, 15);
  } catch {
    return [];
  }
}

// ── Category Definitions ──────────────────────────────────────────────────────
export const CATEGORIES = [
  // Top Mixed Trending (English / Global + Malayalam)
  {
    id: 'trending',
    title: 'Trending Now',
    group: 'global',
    showRank: true,
    description: 'Top trending English & global movies verified on servers',
    fetch: async (page = 1) => {
      const [tmdbRes, embed2Res] = await Promise.all([
        tmdbFetch('/trending/movie/week', { page }),
        page === 1 ? fetch2EmbedTrendingCatalog(1) : Promise.resolve([]),
      ]);
      const combined = [...(tmdbRes.results || []), ...embed2Res];
      const seen = new Set();
      const deduped = combined.filter((m) => {
        if (!m?.id || seen.has(m.id)) return false;
        seen.add(m.id);
        return true;
      });
      return filterAvailableMovies(deduped, 20);
    },
  },
  {
    id: 'malayalam-trending',
    title: 'Malayalam Trending',
    group: 'malayalam',
    description: 'Popular Mollywood hits verified across streaming servers',
    fetch: async (page = 1) => {
      const [p1, p2] = await Promise.all([
        tmdbFetch('/discover/movie', {
          with_original_language: 'ml',
          sort_by: 'popularity.desc',
          'primary_release_date.lte': todayISO(),
          'vote_count.gte': 15,
          page,
        }),
        page === 1 ? fetchItunesMalayalamCatalog('malayalam') : Promise.resolve([]),
      ]);
      const merged = [...(p1.results || []), ...p2];
      const seen = new Set();
      const deduped = merged.filter((m) => {
        if (!m?.id || seen.has(m.id)) return false;
        seen.add(m.id);
        return true;
      });
      return filterAvailableMovies(deduped, 20);
    },
  },
  {
    id: 'trending-series',
    title: 'Trending Web Series & TV',
    group: 'series',
    showRank: true,
    description: 'Popular web series and TV shows verified on servers',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/trending/tv/week', { page });
      return filterAvailableTvShows(res.results, 20);
    },
  },
  {
    id: 'english-popular',
    title: 'English Popular Hits',
    group: 'english',
    description: 'Popular Hollywood & English-language movies ready to stream',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_original_language: 'en',
        sort_by: 'popularity.desc',
        'primary_release_date.lte': todayISO(),
        'vote_count.gte': 50,
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'english-series',
    title: 'Popular English Web Series',
    group: 'series',
    description: 'Binge-worthy English web series & dramas available to play',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/tv', {
        with_original_language: 'en',
        without_genres: '10766,10767,10763',
        sort_by: 'popularity.desc',
        'first_air_date.lte': todayISO(),
        'vote_count.gte': 40,
        page,
      });
      return filterAvailableTvShows(res.results, 20);
    },
  },
  {
    id: 'malayalam-series',
    title: 'Malayalam Web Series & Shows',
    group: 'series',
    description: 'Malayalam web series & regional shows verified on servers',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/tv', {
        with_original_language: 'ml',
        without_genres: '10766,10767,10763',
        sort_by: 'popularity.desc',
        'first_air_date.lte': todayISO(),
        page,
      });
      return filterAvailableTvShows(res.results, 20);
    },
  },
  {
    id: 'indian-series',
    title: 'Indian Web Series (Hindi, Tamil, Telugu)',
    group: 'series',
    description: 'Top Indian OTT web series available across servers',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/tv', {
        with_original_language: 'hi|ta|te',
        without_genres: '10766,10767,10763',
        sort_by: 'popularity.desc',
        'first_air_date.lte': todayISO(),
        'vote_count.gte': 10,
        page,
      });
      return filterAvailableTvShows(res.results, 20);
    },
  },
  {
    id: 'top-rated-series',
    title: 'Top Rated TV Shows',
    group: 'series',
    showRank: true,
    description: 'Critically acclaimed series of all time',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/tv/top_rated', { page });
      return filterAvailableTvShows(res.results, 20);
    },
  },
  {
    id: 'crime-thriller-series',
    title: 'Crime & Mystery Series',
    group: 'series',
    description: 'Dark crime thrillers and detective series',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/tv', {
        with_genres: '80,9648',
        without_genres: '10766,10767,10763',
        sort_by: 'popularity.desc',
        'first_air_date.lte': todayISO(),
        'vote_count.gte': 30,
        page,
      });
      return filterAvailableTvShows(res.results, 20);
    },
  },
  {
    id: 'sci-fi-series',
    title: 'Sci-Fi & Fantasy Series',
    group: 'series',
    description: 'Speculative worlds and sci-fi web series',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/tv', {
        with_genres: '10765',
        without_genres: '10766,10767,10763',
        sort_by: 'popularity.desc',
        'first_air_date.lte': todayISO(),
        'vote_count.gte': 30,
        page,
      });
      return filterAvailableTvShows(res.results, 20);
    },
  },
  {
    id: 'anime-series',
    title: 'Anime & Animated Series',
    group: 'series',
    description: 'Top animated series & anime verified on servers',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/tv', {
        with_genres: '16',
        without_genres: '10766,10767,10763',
        sort_by: 'popularity.desc',
        'first_air_date.lte': todayISO(),
        'vote_count.gte': 30,
        page,
      });
      return filterAvailableTvShows(res.results, 20);
    },
  },
  {
    id: 'server-latest',
    title: 'Verified New on Servers',
    group: 'global',
    description: 'Fresh additions directly from the VidSrc verified index',
    fetch: async () => fetchVidSrcLatestCatalog(20),
  },
  {
    id: 'malayalam-latest',
    title: 'Latest Malayalam Releases',
    group: 'malayalam',
    description: 'Recently released Malayalam films available to stream',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_original_language: 'ml',
        sort_by: 'primary_release_date.desc',
        'primary_release_date.lte': todayISO(),
        'vote_count.gte': 2,
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'english-latest',
    title: 'New English Releases',
    group: 'english',
    description: 'Recently released English movies available across servers',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_original_language: 'en',
        sort_by: 'primary_release_date.desc',
        'primary_release_date.lte': todayISO(),
        'vote_count.gte': 30,
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'top-rated',
    title: 'Top Rated All Time',
    group: 'global',
    showRank: true,
    description: 'Highest rated films across cinema history',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/movie/top_rated', { page });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'malayalam-top-rated',
    title: 'Top Rated Malayalam Classics',
    group: 'malayalam',
    description: 'Acclaimed Malayalam cinema classics and modern masterpieces',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_original_language: 'ml',
        sort_by: 'vote_average.desc',
        'vote_count.gte': 40,
        'primary_release_date.lte': todayISO(),
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'malayalam-thriller',
    title: 'Malayalam Thrillers & Crime',
    group: 'malayalam',
    description: 'Gripping Malayalam suspense, mystery, and crime dramas',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_original_language: 'ml',
        with_genres: '53|80|9648',
        sort_by: 'popularity.desc',
        'vote_count.gte': 5,
        'primary_release_date.lte': todayISO(),
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'malayalam-comedy-romance',
    title: 'Malayalam Comedy & Feel-Good',
    group: 'malayalam',
    description: 'Mollywood comedies, romances, and family entertainers',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_original_language: 'ml',
        with_genres: '35|10749',
        sort_by: 'popularity.desc',
        'vote_count.gte': 5,
        'primary_release_date.lte': todayISO(),
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'tamil-hits',
    title: 'Tamil Cinema Hits',
    group: 'indian',
    description: 'Kollywood blockbusters and thrillers available on servers',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_original_language: 'ta',
        sort_by: 'popularity.desc',
        'vote_count.gte': 10,
        'primary_release_date.lte': todayISO(),
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'hindi-blockbusters',
    title: 'Hindi Blockbusters',
    group: 'indian',
    description: 'Popular Bollywood movies ready to stream',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_original_language: 'hi',
        sort_by: 'popularity.desc',
        'vote_count.gte': 15,
        'primary_release_date.lte': todayISO(),
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'telugu-cinema',
    title: 'Telugu Action & Drama',
    group: 'indian',
    description: 'Tollywood spectacles verified on streaming servers',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_original_language: 'te',
        sort_by: 'popularity.desc',
        'vote_count.gte': 10,
        'primary_release_date.lte': todayISO(),
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'action',
    title: 'Action & Adventure',
    group: 'action',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_genres: '28',
        sort_by: 'popularity.desc',
        'primary_release_date.lte': todayISO(),
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'thriller',
    title: 'Thriller & Mystery',
    group: 'thriller',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_genres: '53,9648',
        sort_by: 'popularity.desc',
        'primary_release_date.lte': todayISO(),
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'crime',
    title: 'Crime & Noir',
    group: 'crime',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_genres: '80',
        sort_by: 'popularity.desc',
        'primary_release_date.lte': todayISO(),
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'sci-fi',
    title: 'Sci-Fi & Fantasy',
    group: 'sci-fi',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_genres: '878,14',
        sort_by: 'popularity.desc',
        'primary_release_date.lte': todayISO(),
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'horror',
    title: 'Horror',
    group: 'horror',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_genres: '27',
        sort_by: 'popularity.desc',
        'primary_release_date.lte': todayISO(),
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'comedy',
    title: 'Comedy',
    group: 'comedy',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_genres: '35',
        sort_by: 'popularity.desc',
        'primary_release_date.lte': todayISO(),
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'romance',
    title: 'Romance',
    group: 'romance',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_genres: '10749',
        sort_by: 'popularity.desc',
        'primary_release_date.lte': todayISO(),
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'drama',
    title: 'Drama',
    group: 'drama',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_genres: '18',
        sort_by: 'popularity.desc',
        'primary_release_date.lte': todayISO(),
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'animation',
    title: 'Animation & Family',
    group: 'animation',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_genres: '16',
        sort_by: 'popularity.desc',
        'primary_release_date.lte': todayISO(),
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'documentary',
    title: 'Documentaries & History',
    group: 'documentary',
    fetch: async (page = 1) => {
      const res = await tmdbFetch('/discover/movie', {
        with_genres: '99',
        sort_by: 'popularity.desc',
        'primary_release_date.lte': todayISO(),
        page,
      });
      return filterAvailableMovies(res.results, 20);
    },
  },
  {
    id: 'archive-malayalam',
    title: 'Malayalam Archive Vault',
    group: 'malayalam',
    description: 'Directly playable Malayalam films from Internet Archive',
    fetch: async () => fetchArchiveMalayalamCatalog(20),
  },
];

export async function getCategoryMovies(categoryId, page = 1) {
  const cat = CATEGORIES.find((c) => c.id === categoryId);
  if (!cat) return [];
  return runDeduplicated(`cat:${categoryId}:${page}`, () => cat.fetch(page));
}

export async function getHeroMovies() {
  return runDeduplicated('hero:movies', async () => {
    const [globalTrending, mlTrending, seriesTrending] = await Promise.all([
      getCategoryMovies('trending', 1),
      getCategoryMovies('malayalam-trending', 1),
      getCategoryMovies('trending-series', 1),
    ]);

    // Blend top Global/English Movies, Malayalam Movies, and Web Series with backdrops
    const pool = [];
    const seen = new Set();
    const maxLen = Math.max(globalTrending.length, mlTrending.length, seriesTrending.length);
    for (let i = 0; i < maxLen && pool.length < 8; i++) {
      for (const src of [globalTrending[i], mlTrending[i], seriesTrending[i]]) {
        const key = src ? `${src.media_type || 'movie'}:${src.id}` : '';
        if (src && src.backdrop_path && !seen.has(key)) {
          seen.add(key);
          pool.push(src);
        }
      }
    }
    return pool;
  });
}

export async function searchAvailableMovies({ q = '', genre = '', lang = '', type = 'all', page = 1 }) {
  const cacheKey = `search:${q}:${genre}:${lang}:${type}:${page}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const wantMovies = type === 'all' || type === 'movie';
  const wantTv = type === 'all' || type === 'tv' || type === 'series';

  if (q.trim()) {
    const [movieSearch, tvSearch, archiveSearch] = await Promise.all([
      wantMovies ? tmdbFetch('/search/movie', { query: q.trim(), page }).catch(() => ({ results: [] })) : Promise.resolve({ results: [] }),
      wantTv ? tmdbFetch('/search/tv', { query: q.trim(), page }).catch(() => ({ results: [] })) : Promise.resolve({ results: [] }),
      wantMovies && (lang === 'ml' || /malayalam|kerala|mollywood/i.test(q))
        ? fetchWithTimeout(
            `https://archive.org/advancedsearch.php?q=${encodeURIComponent(`mediatype:movies AND (${q.trim()})`)}&fl[]=identifier,title,year,description&rows=8&output=json`,
            4000
          )
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        : Promise.resolve(null),
    ]);

    let rawMovies = movieSearch.results || [];
    let rawTv = tvSearch.results || [];
    if (lang) {
      rawMovies = rawMovies.filter((m) => m.original_language === lang);
      rawTv = rawTv.filter((s) => s.original_language === lang);
    }

    const [verifiedMovies, verifiedTv] = await Promise.all([
      wantMovies ? filterAvailableMovies(rawMovies, 18) : Promise.resolve([]),
      wantTv ? filterAvailableTvShows(rawTv, 18) : Promise.resolve([]),
    ]);

    const archiveItems = (archiveSearch?.response?.docs || []).map((doc) => ({
      id: `arch_${doc.identifier}`,
      media_type: 'movie',
      title: doc.title || doc.identifier,
      overview: typeof doc.description === 'string' ? doc.description.slice(0, 220) : '',
      custom_poster: `https://archive.org/services/img/${doc.identifier}`,
      release_date: doc.year ? `${doc.year}-01-01` : '',
      vote_average: 0,
      original_language: 'ml',
      available_servers: ['archive_org'],
      is_archive: true,
    }));

    // Interleave verified movies and verified web series sorted by popularity
    const merged = [...verifiedMovies.map((m) => ({ ...m, media_type: 'movie' })), ...verifiedTv]
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0));

    const combined = [...merged, ...archiveItems];
    setCached(cacheKey, combined);
    return combined;
  }

  // Filter by genre / language / type
  const [movieRes, tvRes] = await Promise.all([
    wantMovies
      ? tmdbFetch('/discover/movie', {
          sort_by: 'popularity.desc',
          'primary_release_date.lte': todayISO(),
          page,
          ...(genre ? { with_genres: genre } : {}),
          ...(lang ? { with_original_language: lang } : {}),
        }).catch(() => ({ results: [] }))
      : Promise.resolve({ results: [] }),
    wantTv
      ? tmdbFetch('/discover/tv', {
          sort_by: 'popularity.desc',
          without_genres: '10766,10767,10763',
          'first_air_date.lte': todayISO(),
          page,
          ...(genre ? { with_genres: genre } : {}),
          ...(lang ? { with_original_language: lang } : {}),
        }).catch(() => ({ results: [] }))
      : Promise.resolve({ results: [] }),
  ]);

  const [verifiedMovies, verifiedTv] = await Promise.all([
    wantMovies ? filterAvailableMovies(movieRes.results || [], 18) : Promise.resolve([]),
    wantTv ? filterAvailableTvShows(tvRes.results || [], 18) : Promise.resolve([]),
  ]);

  const combined = [...verifiedMovies.map((m) => ({ ...m, media_type: 'movie' })), ...verifiedTv]
    .sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
  setCached(cacheKey, combined);
  return combined;
}

export async function getTvFullDetails(id, season = 1, episode = 1) {
  const key = String(id);
  const [details, watchProviders, seasonData, servers] = await Promise.all([
    tmdbFetch(`/tv/${key}`, { append_to_response: 'credits,videos,similar,external_ids' }),
    tmdbFetch(`/tv/${key}/watch/providers`).catch(() => ({ results: {} })),
    tmdbFetch(`/tv/${key}/season/${season}`).catch(() => ({ episodes: [] })),
    getTvServersWithStatus(key, season, episode),
  ]);

  const similarVerified = await filterAvailableTvShows(details?.similar?.results || [], 8);

  return {
    ...details,
    media_type: 'tv',
    title: details.name || details.title,
    release_date: details.first_air_date || details.release_date,
    watch_providers_in: watchProviders?.results?.IN || null,
    current_season: seasonData,
    similar: { ...(details.similar || {}), results: similarVerified },
    servers,
  };
}

export async function getTvSeasonDetails(id, seasonNumber = 1) {
  return tmdbFetch(`/tv/${id}/season/${seasonNumber}`);
}

export async function getMovieFullDetails(id) {
  const key = String(id);
  if (key.startsWith('arch_')) {
    const identifier = key.replace(/^arch_/, '');
    const meta = await fetchWithTimeout(`https://archive.org/metadata/${identifier}`, 5000)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    const md = meta?.metadata || {};
    return {
      id: key,
      title: md.title || identifier,
      overview: md.description || 'Malayalam film hosted on Internet Archive.',
      release_date: md.year ? `${md.year}-01-01` : '',
      original_language: 'ml',
      custom_poster: `https://archive.org/services/img/${identifier}`,
      custom_backdrop: `https://archive.org/services/img/${identifier}`,
      genres: [{ id: 0, name: 'Malayalam Archive' }],
      vote_average: 0,
      is_archive: true,
      servers: await getMovieServersWithStatus(key),
    };
  }

  const [details, watchProviders] = await Promise.all([
    tmdbFetch(`/movie/${key}`, { append_to_response: 'credits,videos,similar,external_ids' }),
    tmdbFetch(`/movie/${key}/watch/providers`).catch(() => ({ results: {} })),
  ]);

  const imdbId = details?.external_ids?.imdb_id || null;
  const [servers, similarVerified] = await Promise.all([
    getMovieServersWithStatus(key, imdbId),
    filterAvailableMovies(details?.similar?.results || [], 8),
  ]);

  return {
    ...details,
    watch_providers_in: watchProviders?.results?.IN || null,
    similar: { ...(details.similar || {}), results: similarVerified },
    servers,
  };
}
