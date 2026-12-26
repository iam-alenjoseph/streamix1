import { tmdb, GENRE_IDS } from './tmdb';

// ── Mock DB using Local Storage ───────────────────────────────────────────
const getStorage = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return [];
  }
};
const setStorage = (key, data) => {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
};

// ── Padam Catalog & Multi-Server API ──────────────────────────────────────
// Talks to local proxy in dev, same-origin /api/padam on Vercel, and Vercel API on GitHub Pages.
const DEFAULT_API_BASE =
  import.meta.env.DEV || (typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app'))
    ? '/api/padam'
    : 'https://streamixcom.vercel.app/api/padam';
const API_BASE = (import.meta.env.VITE_API_BASE || DEFAULT_API_BASE).replace(/\/+$/, '');
const TMDB_KEY = import.meta.env.VITE_TMDB_API_KEY || '8265bd1679663a7ea12ac168da84d2e8';
const TMDB_BASE = 'https://api.tmdb.org/3';

let backendAvailable = null;

async function checkBackend() {
  if (backendAvailable !== null) return backendAvailable;
  try {
    const c = new AbortController();
    setTimeout(() => c.abort(), 4000);
    const res = await fetch(`${API_BASE}/health`, { signal: c.signal });
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const data = await res.json();
      backendAvailable = Boolean(data?.status === 'ok');
    } else {
      backendAvailable = false;
    }
  } catch {
    backendAvailable = false;
  }
  return backendAvailable;
}

async function apiFetch(endpoint) {
  const hasBackend = await checkBackend();
  if (!hasBackend) throw new Error('Static mode');
  const res = await fetch(`${API_BASE}${endpoint}`);
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw new Error('Non-JSON response');
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

async function tmdbDiscover(params) {
  const url = new URL(`${TMDB_BASE}/discover/movie`);
  url.searchParams.set('api_key', TMDB_KEY);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, String(v)));
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`TMDB HTTP ${res.status}`);
  return res.json();
}

export const FALLBACK_SERVERS = [
  { id: 'autoembed', name: 'AutoEmbed', label: 'Primary HD', quality: '1080p', url: (id) => `https://autoembed.co/movie/tmdb/${id}`, available: true, verified: false },
  { id: 'vidlink', name: 'VidLink', label: '4K Fast', quality: '4K', url: (id) => `https://vidlink.pro/movie/${id}?primaryColor=E50914&secondaryColor=141414&autoplay=true`, available: true, verified: false },
  { id: 'nontongo', name: 'NontonGo', label: 'Multi-Sub', quality: 'FHD', url: (id) => `https://www.nontongo.win/embed/movie/${id}`, available: true, verified: false },
  { id: 'vidsrc_me', name: 'VidSrc.me', label: 'Global CDN', quality: 'FHD', url: (id) => `https://vidsrc.me/embed/movie?tmdb=${id}`, available: true, verified: false },
  { id: 'vidsrc_sh', name: 'VidSrc.sh', label: 'Mirror HD', quality: '1080p', url: (id) => `https://vidsrc.sh/embed/movie?tmdb=${id}`, available: true, verified: false },
  { id: '2embed', name: '2Embed', label: 'Multi-Host', quality: 'HD', url: (id, imdb) => `https://www.2embed.cc/embed/${imdb || id}`, available: true, verified: false },
  { id: 'vidfast', name: 'VidFast', label: 'Low Latency', quality: '1080p', url: (id) => `https://vidfast.pro/movie/${id}?autoPlay=true&theme=E50914`, available: true, verified: false },
  { id: 'vidzee', name: 'VidZee', label: 'Multi-Audio', quality: 'FHD', url: (id) => `https://player.vidzee.wtf/embed/movie/${id}`, available: true, verified: false },
  { id: 'vidcore', name: 'VidCore', label: 'Backup HD', quality: 'HD', url: (id) => `https://vidcore.net/embed/movie/${id}`, available: true, verified: false },
  { id: 'vidrock', name: 'VidRock', label: 'Stream Plus', quality: '1080p', url: (id) => `https://vidrock.net/movie/${id}`, available: true, verified: false },
  { id: 'vidsrc_pm', name: 'VidPrime', label: 'Cloud Stream', quality: 'FHD', url: (id) => `https://vidsrc.pm/embed/movie/${id}`, available: true, verified: false },
  { id: 'vidsrc_su', name: 'VidSrc.su', label: 'Alt Mirror', quality: 'HD', url: (id) => `https://vidsrc.su/embed/movie/${id}`, available: true, verified: false },
  { id: 'smashystream', name: 'Smashy', label: 'Regional Alt', quality: 'FHD', url: (id) => `https://embed.smashystream.com/playere.php?tmdb=${id}`, available: true, verified: false },
  { id: 'vidnest', name: 'VidNest', label: 'Edge Server', quality: 'HD', url: (id) => `https://vidnest.fun/movie/${id}`, available: true, verified: false },
];

export const TV_FALLBACK_SERVERS = [
  { id: 'autoembed', name: 'AutoEmbed', label: 'Primary HD', quality: '1080p', url: (id, s, e) => `https://autoembed.co/tv/tmdb/${id}-${s}-${e}`, available: true, verified: false },
  { id: 'vidlink', name: 'VidLink', label: '4K Fast', quality: '4K', url: (id, s, e) => `https://vidlink.pro/tv/${id}/${s}/${e}?primaryColor=E50914&secondaryColor=141414&autoplay=true`, available: true, verified: false },
  { id: 'nontongo', name: 'NontonGo', label: 'Multi-Sub', quality: 'FHD', url: (id, s, e) => `https://www.nontongo.win/embed/tv/${id}/${s}/${e}`, available: true, verified: false },
  { id: 'vidsrc_me', name: 'VidSrc.me', label: 'Global CDN', quality: 'FHD', url: (id, s, e) => `https://vidsrc.me/embed/tv?tmdb=${id}&season=${s}&episode=${e}`, available: true, verified: false },
  { id: 'vidsrc_sh', name: 'VidSrc.sh', label: 'Mirror HD', quality: '1080p', url: (id, s, e) => `https://vidsrc.sh/embed/tv?tmdb=${id}&season=${s}&episode=${e}`, available: true, verified: false },
  { id: '2embed', name: '2Embed', label: 'Multi-Host', quality: 'HD', url: (id, s, e) => `https://www.2embed.cc/embedtv/${id}&s=${s}&e=${e}`, available: true, verified: false },
  { id: 'vidfast', name: 'VidFast', label: 'Low Latency', quality: '1080p', url: (id, s, e) => `https://vidfast.pro/tv/${id}/${s}/${e}?autoPlay=true&theme=E50914`, available: true, verified: false },
  { id: 'vidzee', name: 'VidZee', label: 'Multi-Audio', quality: 'FHD', url: (id, s, e) => `https://player.vidzee.wtf/embed/tv/${id}/${s}/${e}`, available: true, verified: false },
  { id: 'vidcore', name: 'VidCore', label: 'Backup HD', quality: 'HD', url: (id, s, e) => `https://vidcore.net/embed/tv/${id}/${s}/${e}`, available: true, verified: false },
  { id: 'vidrock', name: 'VidRock', label: 'Stream Plus', quality: '1080p', url: (id, s, e) => `https://vidrock.net/tv/${id}/${s}/${e}`, available: true, verified: false },
  { id: 'vidsrc_pm', name: 'VidPrime', label: 'Cloud Stream', quality: 'FHD', url: (id, s, e) => `https://vidsrc.pm/embed/tv/${id}/${s}/${e}`, available: true, verified: false },
  { id: 'vidsrc_su', name: 'VidSrc.su', label: 'Alt Mirror', quality: 'HD', url: (id, s, e) => `https://vidsrc.su/embed/tv/${id}/${s}/${e}`, available: true, verified: false },
  { id: 'smashystream', name: 'Smashy', label: 'Regional Alt', quality: 'FHD', url: (id, s, e) => `https://embed.smashystream.com/playere.php?tmdb=${id}&season=${s}&episode=${e}`, available: true, verified: false },
  { id: 'vidnest', name: 'VidNest', label: 'Edge Server', quality: 'HD', url: (id, s, e) => `https://vidnest.fun/tv/${id}/${s}/${e}`, available: true, verified: false },
];

export const FALLBACK_CATEGORIES = [
  { id: 'trending', title: 'Trending Now', group: 'global', showRank: true, description: 'Top trending English & global movies worldwide' },
  { id: 'malayalam-trending', title: 'Malayalam Trending', group: 'malayalam', description: 'Popular Mollywood hits verified across streaming servers' },
  { id: 'trending-series', title: 'Trending Web Series & TV', group: 'series', showRank: true, description: 'Popular web series and TV shows verified on servers' },
  { id: 'english-popular', title: 'English Popular Hits', group: 'english', description: 'Popular Hollywood & English-language movies ready to stream' },
  { id: 'english-series', title: 'Popular English Web Series', group: 'series', description: 'Binge-worthy English web series & dramas available to play' },
  { id: 'malayalam-series', title: 'Malayalam Web Series & Shows', group: 'series', description: 'Malayalam web series & regional shows verified on servers' },
  { id: 'indian-series', title: 'Indian Web Series (Hindi, Tamil, Telugu)', group: 'series', description: 'Top Indian OTT web series available across servers' },
  { id: 'server-latest', title: 'Verified New on Servers', group: 'global', description: 'Fresh additions directly from VidSrc verified index' },
  { id: 'malayalam-latest', title: 'Latest Malayalam Releases', group: 'malayalam', description: 'Recently released Malayalam films available to stream' },
  { id: 'english-latest', title: 'New English Releases', group: 'english', description: 'Recently released English movies available across servers' },
  { id: 'top-rated', title: 'Top Rated All Time', group: 'global', showRank: true },
  { id: 'top-rated-series', title: 'Top Rated TV Shows', group: 'series', showRank: true, description: 'Critically acclaimed series of all time' },
  { id: 'malayalam-top-rated', title: 'Top Rated Malayalam Classics', group: 'malayalam', description: 'Acclaimed Malayalam cinema classics and modern masterpieces' },
  { id: 'malayalam-thriller', title: 'Malayalam Thrillers & Crime', group: 'malayalam', description: 'Gripping Malayalam suspense, mystery, and crime dramas' },
  { id: 'malayalam-comedy-romance', title: 'Malayalam Comedy & Feel-Good', group: 'malayalam', description: 'Mollywood comedies, romances, and family entertainers' },
  { id: 'crime-thriller-series', title: 'Crime & Mystery Series', group: 'series', description: 'Dark crime thrillers and detective series' },
  { id: 'sci-fi-series', title: 'Sci-Fi & Fantasy Series', group: 'series', description: 'Speculative worlds and sci-fi web series' },
  { id: 'anime-series', title: 'Anime & Animated Series', group: 'series', description: 'Top animated series & anime verified on servers' },
  { id: 'tamil-hits', title: 'Tamil Cinema Hits', group: 'indian', description: 'Kollywood blockbusters and thrillers available on servers' },
  { id: 'hindi-blockbusters', title: 'Hindi Blockbusters', group: 'indian', description: 'Popular Bollywood movies ready to stream' },
  { id: 'telugu-cinema', title: 'Telugu Action & Drama', group: 'indian', description: 'Tollywood spectacles verified on streaming servers' },
  { id: 'action', title: 'Action & Adventure', group: 'action' },
  { id: 'thriller', title: 'Thriller & Mystery', group: 'thriller' },
  { id: 'crime', title: 'Crime & Noir', group: 'crime' },
  { id: 'sci-fi', title: 'Sci-Fi & Fantasy', group: 'sci-fi' },
  { id: 'horror', title: 'Horror', group: 'horror' },
  { id: 'comedy', title: 'Comedy', group: 'comedy' },
  { id: 'romance', title: 'Romance', group: 'romance' },
  { id: 'drama', title: 'Drama', group: 'drama' },
  { id: 'animation', title: 'Animation & Family', group: 'animation' },
  { id: 'documentary', title: 'Documentaries & History', group: 'documentary' },
  { id: 'archive-malayalam', title: 'Malayalam Archive Vault', group: 'malayalam', description: 'Directly playable Malayalam films from Internet Archive' },
];

const filterReleasedMovies = (list) => {
  const today = new Date().toISOString().slice(0, 10);
  return (list || [])
    .filter((m) => m && m.id && m.poster_path && m.release_date && m.release_date <= today)
    .map((m) => ({ ...m, media_type: 'movie' }));
};

const filterReleasedTv = (list) => {
  const today = new Date().toISOString().slice(0, 10);
  return (list || [])
    .filter((s) => s && s.id && s.poster_path && s.first_air_date && s.first_air_date <= today)
    .map((s) => ({
      ...s,
      media_type: 'tv',
      title: s.name || s.title,
      release_date: s.first_air_date || s.release_date,
    }));
};

async function fetchArchiveMalayalamStatic(limit = 20) {
  try {
    const q = 'mediatype:movies AND language:malayalam';
    const url =
      `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}` +
      `&fl[]=identifier,title,year,description&sort[]=downloads+desc&rows=${limit}&output=json`;
    const res = await fetch(url);
    const data = await res.json();
    return (data?.response?.docs || []).map((doc) => ({
      id: `arch_${doc.identifier}`,
      media_type: 'movie',
      title: doc.title || doc.identifier,
      overview: typeof doc.description === 'string' ? doc.description.slice(0, 240) : '',
      poster_path: null,
      custom_poster: `https://archive.org/services/img/${doc.identifier}`,
      custom_backdrop: `https://archive.org/services/img/${doc.identifier}`,
      release_date: doc.year ? `${doc.year}-01-01` : '2000-01-01',
      vote_average: 0,
      original_language: 'ml',
      available_servers: ['archive_org'],
      is_archive: true,
    }));
  } catch {
    return [];
  }
}

async function fetchVidSrcStatic(limit = 18) {
  try {
    const res = await fetch('https://vidsrc.me/movies/latest/page-1.json');
    const data = await res.json();
    const items = (data?.result || []).slice(0, limit);
    const details = await Promise.all(
      items.map((it) => tmdb.details(it.tmdb_id).catch(() => null))
    );
    return details
      .filter((d) => d && d.poster_path)
      .map((d) => ({ ...d, media_type: 'movie', available_servers: ['vidsrc_me'] }));
  } catch {
    return [];
  }
}

export const padamApi = {
  async getCategories() {
    try {
      const res = await apiFetch('/categories');
      return res.data || FALLBACK_CATEGORIES;
    } catch {
      return FALLBACK_CATEGORIES;
    }
  },

  async getHero() {
    try {
      const res = await apiFetch('/hero');
      if (res.results?.length) return res.results;
      throw new Error('Empty hero');
    } catch {
      const today = new Date().toISOString().slice(0, 10);
      const [tr, ml, tv] = await Promise.all([
        tmdb.trending().catch(() => ({ results: [] })),
        tmdbDiscover({ with_original_language: 'ml', sort_by: 'popularity.desc', 'primary_release_date.lte': today, 'vote_count.gte': 15 }).catch(() => ({ results: [] })),
        tmdb.tvTrending().catch(() => ({ results: [] })),
      ]);
      const trList = filterReleasedMovies(tr.results).filter((m) => m.backdrop_path);
      const mlList = filterReleasedMovies(ml.results).filter((m) => m.backdrop_path);
      const tvList = filterReleasedTv(tv.results).filter((s) => s.backdrop_path);
      const blended = [];
      const seen = new Set();
      for (let i = 0; i < 4 && blended.length < 8; i++) {
        for (const item of [trList[i], mlList[i], tvList[i]]) {
          const key = item ? `${item.media_type}:${item.id}` : '';
          if (item && !seen.has(key)) {
            seen.add(key);
            blended.push(item);
          }
        }
      }
      return blended;
    }
  },

  async getCategoryRow(categoryId, page = 1) {
    try {
      const res = await apiFetch(`/row/${encodeURIComponent(categoryId)}?page=${page}`);
      return res.results || [];
    } catch {
      const today = new Date().toISOString().slice(0, 10);
      if (categoryId === 'archive-malayalam') return fetchArchiveMalayalamStatic(20);
      if (categoryId === 'server-latest') return fetchVidSrcStatic(18);

      // TV & Web Series static fallbacks
      if (categoryId === 'trending-series') {
        const res = await tmdb.tvTrending(page);
        return filterReleasedTv(res?.results);
      }
      if (categoryId === 'english-series') {
        const res = await tmdb.discoverTv({ with_original_language: 'en', 'vote_count.gte': 40, page });
        return filterReleasedTv(res?.results);
      }
      if (categoryId === 'malayalam-series') {
        const res = await tmdb.discoverTv({ with_original_language: 'ml', 'vote_count.gte': 2, page });
        return filterReleasedTv(res?.results);
      }
      if (categoryId === 'indian-series') {
        const res = await tmdb.discoverTv({ with_original_language: 'hi|ta|te', 'vote_count.gte': 10, page });
        return filterReleasedTv(res?.results);
      }
      if (categoryId === 'top-rated-series') {
        const res = await tmdb.tvTopRated(page);
        return filterReleasedTv(res?.results);
      }
      if (categoryId === 'crime-thriller-series') {
        const res = await tmdb.discoverTv({ with_genres: '80,9648', 'vote_count.gte': 30, page });
        return filterReleasedTv(res?.results);
      }
      if (categoryId === 'sci-fi-series') {
        const res = await tmdb.discoverTv({ with_genres: '10765', 'vote_count.gte': 30, page });
        return filterReleasedTv(res?.results);
      }
      if (categoryId === 'anime-series') {
        const res = await tmdb.discoverTv({ with_genres: '16', 'vote_count.gte': 30, page });
        return filterReleasedTv(res?.results);
      }

      // Movie static fallbacks
      let data;
      if (categoryId === 'malayalam-trending') {
        data = await tmdbDiscover({ with_original_language: 'ml', sort_by: 'popularity.desc', 'primary_release_date.lte': today, 'vote_count.gte': 15, page });
      } else if (categoryId === 'english-popular') {
        data = await tmdbDiscover({ with_original_language: 'en', sort_by: 'popularity.desc', 'primary_release_date.lte': today, 'vote_count.gte': 50, page });
      } else if (categoryId === 'english-latest') {
        data = await tmdbDiscover({ with_original_language: 'en', sort_by: 'primary_release_date.desc', 'primary_release_date.lte': today, 'vote_count.gte': 30, page });
      } else if (categoryId === 'malayalam-latest') {
        data = await tmdbDiscover({ with_original_language: 'ml', sort_by: 'primary_release_date.desc', 'primary_release_date.lte': today, 'vote_count.gte': 2, page });
      } else if (categoryId === 'malayalam-top-rated') {
        data = await tmdbDiscover({ with_original_language: 'ml', sort_by: 'vote_average.desc', 'vote_count.gte': 40, 'primary_release_date.lte': today, page });
      } else if (categoryId === 'malayalam-thriller') {
        data = await tmdbDiscover({ with_original_language: 'ml', with_genres: '53|80|9648', sort_by: 'popularity.desc', 'vote_count.gte': 5, 'primary_release_date.lte': today, page });
      } else if (categoryId === 'malayalam-comedy-romance') {
        data = await tmdbDiscover({ with_original_language: 'ml', with_genres: '35|10749', sort_by: 'popularity.desc', 'vote_count.gte': 5, 'primary_release_date.lte': today, page });
      } else if (categoryId === 'tamil-hits') {
        data = await tmdbDiscover({ with_original_language: 'ta', sort_by: 'popularity.desc', 'vote_count.gte': 10, 'primary_release_date.lte': today, page });
      } else if (categoryId === 'hindi-blockbusters') {
        data = await tmdbDiscover({ with_original_language: 'hi', sort_by: 'popularity.desc', 'vote_count.gte': 15, 'primary_release_date.lte': today, page });
      } else if (categoryId === 'telugu-cinema') {
        data = await tmdbDiscover({ with_original_language: 'te', sort_by: 'popularity.desc', 'vote_count.gte': 10, 'primary_release_date.lte': today, page });
      } else if (categoryId === 'trending') {
        data = await tmdb.trending(page);
      } else if (categoryId === 'top-rated') {
        data = await tmdb.topRated(page);
      } else {
        const map = {
          action: GENRE_IDS.Action,
          thriller: '53,9648',
          crime: GENRE_IDS.Crime,
          'sci-fi': '878,14',
          horror: GENRE_IDS.Horror,
          comedy: GENRE_IDS.Comedy,
          romance: GENRE_IDS.Romance,
          drama: GENRE_IDS.Drama,
          animation: GENRE_IDS.Animation,
          documentary: GENRE_IDS.Documentary,
        };
        data = map[categoryId] ? await tmdb.byGenre(map[categoryId], page) : await tmdb.popular(page);
      }
      return filterReleasedMovies(data?.results);
    }
  },

  async search({ q = '', genre = '', lang = '', category = '', type = 'all', page = 1 }) {
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (genre) params.set('genre', genre);
      if (lang) params.set('lang', lang);
      if (category) params.set('category', category);
      if (type && type !== 'all') params.set('type', type);
      params.set('page', String(page));
      const res = await apiFetch(`/search?${params.toString()}`);
      return res.results || [];
    } catch {
      const today = new Date().toISOString().slice(0, 10);
      if (category && !q && !genre && !lang) return this.getCategoryRow(category, page);

      const wantMovies = type === 'all' || type === 'movie';
      const wantTv = type === 'all' || type === 'tv' || type === 'series';

      const [mRes, tRes] = await Promise.all([
        wantMovies
          ? (q
              ? tmdb.search(q, page)
              : tmdbDiscover({
                  sort_by: 'popularity.desc',
                  'primary_release_date.lte': today,
                  page,
                  ...(genre ? { with_genres: genre } : {}),
                  ...(lang ? { with_original_language: lang } : {}),
                })
            ).catch(() => ({ results: [] }))
          : Promise.resolve({ results: [] }),
        wantTv
          ? (q
              ? tmdb.searchTv(q, page)
              : tmdb.discoverTv({
                  page,
                  ...(genre ? { with_genres: genre } : {}),
                  ...(lang ? { with_original_language: lang } : {}),
                })
            ).catch(() => ({ results: [] }))
          : Promise.resolve({ results: [] }),
      ]);

      let movies = filterReleasedMovies(mRes?.results);
      let shows = filterReleasedTv(tRes?.results);
      if (q && lang) {
        movies = movies.filter((m) => m.original_language === lang);
        shows = shows.filter((s) => s.original_language === lang);
      }

      return [...movies, ...shows].sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    }
  },

  async getMovieDetails(id) {
    try {
      const res = await apiFetch(`/movie/${encodeURIComponent(id)}`);
      return res.data;
    } catch {
      const key = String(id);
      if (key.startsWith('arch_')) {
        const identifier = key.replace(/^arch_/, '');
        const meta = await fetch(`https://archive.org/metadata/${identifier}`).then((r) => r.json()).catch(() => ({}));
        const md = meta?.metadata || {};
        return {
          id: key,
          media_type: 'movie',
          title: md.title || identifier,
          overview: md.description || 'Malayalam film hosted on Internet Archive.',
          release_date: md.year ? `${md.year}-01-01` : '',
          original_language: 'ml',
          custom_poster: `https://archive.org/services/img/${identifier}`,
          custom_backdrop: `https://archive.org/services/img/${identifier}`,
          genres: [{ id: 0, name: 'Malayalam Archive' }],
          vote_average: 0,
          is_archive: true,
          servers: [{
            id: 'archive_org',
            name: 'Archive.org',
            label: 'Direct Stream',
            quality: 'HD',
            url: `https://archive.org/embed/${identifier}`,
            available: true,
            verified: true,
          }],
        };
      }

      const [data, wp] = await Promise.all([
        tmdb.details(id),
        fetch(`${TMDB_BASE}/movie/${id}/watch/providers?api_key=${TMDB_KEY}`).then((r) => r.json()).catch(() => ({ results: {} })),
      ]);
      const imdbId = data?.external_ids?.imdb_id || null;
      return {
        ...data,
        media_type: 'movie',
        watch_providers_in: wp?.results?.IN || null,
        similar: { ...(data.similar || {}), results: filterReleasedMovies(data?.similar?.results || []).slice(0, 8) },
        servers: FALLBACK_SERVERS.map((s) => ({
          ...s,
          url: s.url(id, imdbId),
        })),
      };
    }
  },

  async getTvDetails(id, season = 1, episode = 1) {
    try {
      const res = await apiFetch(`/tv/${encodeURIComponent(id)}?season=${season}&episode=${episode}`);
      return res.data;
    } catch {
      const [data, wp, seasonData] = await Promise.all([
        tmdb.tvDetails(id),
        fetch(`${TMDB_BASE}/tv/${id}/watch/providers?api_key=${TMDB_KEY}`).then((r) => r.json()).catch(() => ({ results: {} })),
        tmdb.tvSeason(id, season).catch(() => ({ episodes: [] })),
      ]);
      return {
        ...data,
        media_type: 'tv',
        title: data.name || data.title,
        release_date: data.first_air_date || data.release_date,
        watch_providers_in: wp?.results?.IN || null,
        current_season: seasonData,
        similar: { ...(data.similar || {}), results: filterReleasedTv(data?.similar?.results || []).slice(0, 8) },
        servers: TV_FALLBACK_SERVERS.map((s) => ({
          ...s,
          url: s.url(id, season, episode),
        })),
      };
    }
  },

  async getTvSeason(id, season = 1) {
    try {
      const res = await apiFetch(`/tv/${encodeURIComponent(id)}/season/${season}`);
      return res.data;
    } catch {
      return tmdb.tvSeason(id, season);
    }
  },
};

// ── Movies (Mock) ─────────────────────────────────────────────────────────
export const moviesApi = {
  getCategories: async () => padamApi.getCategories().then((data) => ({ success: true, data })),
  getMovie: async (id) => padamApi.getMovieDetails(id).then((data) => ({ success: true, data })),
  getAll: async () => ({ success: true, data: [] }),
};

// ── Search (Mock / Delegated) ─────────────────────────────────────────────
export const searchApi = {
  search: async (query, genre = '') =>
    padamApi.search({ q: query, genre }).then((data) => ({ success: true, data })),
};

// ── Watchlist (Local Storage) ─────────────────────────────────────────────
export const watchlistApi = {
  get: async () => {
    const list = getStorage('streamix_watchlist');
    return { success: true, data: list };
  },
  add: async (movieId) => {
    const list = getStorage('streamix_watchlist');
    if (!list.find((m) => String(m.id) === String(movieId))) {
      list.push({ id: movieId });
      setStorage('streamix_watchlist', list);
    }
    return { success: true, data: list };
  },
  remove: async (movieId) => {
    const list = getStorage('streamix_watchlist');
    const newList = list.filter((m) => String(m.id) !== String(movieId));
    setStorage('streamix_watchlist', newList);
    return { success: true };
  },
};

// ── History (Local Storage, supports movies & TV series) ──────────────────
export const historyApi = {
  get: async () => {
    const list = getStorage('streamix_history');
    return { success: true, data: list };
  },
  add: async (itemOrId, extra = {}) => {
    const isObj = itemOrId && typeof itemOrId === 'object';
    const id = isObj ? itemOrId.id : itemOrId;
    if (!id) return { success: false, data: getStorage('streamix_history') };
    const mediaType = extra.media_type || (isObj && (itemOrId.media_type === 'tv' || itemOrId.first_air_date) ? 'tv' : 'movie');

    const entry = isObj
      ? {
          id: itemOrId.id,
          media_type: mediaType,
          title: itemOrId.title || itemOrId.name || 'Untitled',
          poster_path: itemOrId.poster_path || null,
          custom_poster: itemOrId.custom_poster || null,
          season: mediaType === 'tv' ? extra.season || 1 : null,
          episode: mediaType === 'tv' ? extra.episode || 1 : null,
          serverName: extra.serverName || '',
          watched_at: new Date().toISOString(),
        }
      : {
          id,
          media_type: mediaType,
          season: mediaType === 'tv' ? extra.season || 1 : null,
          episode: mediaType === 'tv' ? extra.episode || 1 : null,
          serverName: extra.serverName || '',
          watched_at: new Date().toISOString(),
        };

    const filtered = getStorage('streamix_history').filter(
      (m) => !(String(m.id) === String(id) && (m.media_type || 'movie') === mediaType)
    );
    const list = [...filtered, entry].slice(-60);
    setStorage('streamix_history', list);
    return { success: true, data: list };
  },
};

// ── Auth (Local Storage) ──────────────────────────────────────────────────
export const authApi = {
  me: async () => {
    const user = JSON.parse(localStorage.getItem('streamix_user'));
    if (!user) throw new Error('Not logged in');
    return { success: true, data: user };
  },
  login: async (email) => {
    const existing = JSON.parse(localStorage.getItem('streamix_user'));
    const id = existing?.email === email && existing?.id ? existing.id : crypto.randomUUID();
    const user = { id, email, name: email.split('@')[0], role: 'user' };
    localStorage.setItem('streamix_user', JSON.stringify(user));
    return { success: true, data: user };
  },
  register: async (name, email) => {
    const user = { id: crypto.randomUUID(), email, name, role: 'user' };
    localStorage.setItem('streamix_user', JSON.stringify(user));
    return { success: true, data: user };
  },
  logout: async () => {
    localStorage.removeItem('streamix_user');
    return { success: true };
  },
};

// ── Admin (Mock) ──────────────────────────────────────────────────────────
export const adminApi = {
  getUsers: async () => ({ success: true, data: [] }),
  addMovie: async () => ({ success: true, data: null }),
};

// ── Legacy TMDB helper ────────────────────────────────────────────────────
export const tmdbApi = {
  popular: async (page = 1) => tmdb.popular(page),
  search: async (query) => tmdb.search(query),
  trending: async () => tmdb.trending(),
  movie: async (id) => tmdb.details(id),
  tvTrending: async (page = 1) => tmdb.tvTrending(page),
  tvDetails: async (id) => tmdb.tvDetails(id),
  tvSeason: async (id, season = 1) => tmdb.tvSeason(id, season),
  searchTv: async (query, page = 1) => tmdb.searchTv(query, page),
};

export const healthApi = {
  check: async () => {
    const ok = await checkBackend();
    return { success: true, status: 'ok', using: ok ? 'padam-express-api' : 'static-fallback' };
  },
};
