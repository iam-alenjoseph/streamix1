import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CACHE_FILE = process.env.VERCEL
  ? '/tmp/availability_cache.json'
  : path.join(__dirname, '..', '..', 'storage', 'availability_cache.json');

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// Cache TTLs: 12 hours for verified available, 2 hours for unavailable
const TTL_AVAILABLE_MS = 12 * 60 * 60 * 1000;
const TTL_UNAVAILABLE_MS = 2 * 60 * 60 * 1000;

// In-memory availability cache: { [tmdbId]: { available, servers, checkedAt } }
let availabilityCache = {};
try {
  if (fs.existsSync(CACHE_FILE)) {
    availabilityCache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')) || {};
  }
} catch {
  availabilityCache = {};
}

let cacheWriteTimer = null;
function scheduleCacheSave() {
  if (cacheWriteTimer) return;
  cacheWriteTimer = setTimeout(() => {
    cacheWriteTimer = null;
    try {
      const dir = path.dirname(CACHE_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(CACHE_FILE, JSON.stringify(availabilityCache));
    } catch {
      // Ignore cache persistence errors
    }
  }, 2000);
}

// ── Streaming Servers Registry ────────────────────────────────────────────────
export const STREAMING_SERVERS = [
  {
    id: 'autoembed',
    name: 'AutoEmbed',
    label: 'Primary HD',
    quality: '1080p',
    supportsCheck: true,
    url: (tmdbId) => `https://autoembed.co/movie/tmdb/${tmdbId}`,
  },
  {
    id: 'vidlink',
    name: 'VidLink',
    label: '4K Fast',
    quality: '4K',
    supportsCheck: true,
    url: (tmdbId) => `https://vidlink.pro/movie/${tmdbId}?primaryColor=E50914&secondaryColor=141414&autoplay=true`,
  },
  {
    id: 'nontongo',
    name: 'NontonGo',
    label: 'Multi-Sub',
    quality: 'FHD',
    supportsCheck: true,
    url: (tmdbId) => `https://www.nontongo.win/embed/movie/${tmdbId}`,
  },
  {
    id: 'vidsrc_me',
    name: 'VidSrc.me',
    label: 'Global CDN',
    quality: 'FHD',
    supportsCheck: true,
    url: (tmdbId) => `https://vidsrc.me/embed/movie?tmdb=${tmdbId}`,
  },
  {
    id: 'vidsrc_sh',
    name: 'VidSrc.sh',
    label: 'Mirror HD',
    quality: '1080p',
    supportsCheck: false,
    url: (tmdbId) => `https://vidsrc.sh/embed/movie?tmdb=${tmdbId}`,
  },
  {
    id: '2embed',
    name: '2Embed',
    label: 'Multi-Host',
    quality: 'HD',
    supportsCheck: true,
    url: (tmdbId, imdbId) => `https://www.2embed.cc/embed/${imdbId || tmdbId}`,
  },
  {
    id: 'vidfast',
    name: 'VidFast',
    label: 'Low Latency',
    quality: '1080p',
    supportsCheck: true,
    url: (tmdbId) => `https://vidfast.pro/movie/${tmdbId}?autoPlay=true&theme=E50914`,
  },
  {
    id: 'vidzee',
    name: 'VidZee',
    label: 'Multi-Audio',
    quality: 'FHD',
    supportsCheck: true,
    url: (tmdbId) => `https://player.vidzee.wtf/embed/movie/${tmdbId}`,
  },
  {
    id: 'vidcore',
    name: 'VidCore',
    label: 'Backup HD',
    quality: 'HD',
    supportsCheck: true,
    url: (tmdbId) => `https://vidcore.net/embed/movie/${tmdbId}`,
  },
  {
    id: 'vidrock',
    name: 'VidRock',
    label: 'Stream Plus',
    quality: '1080p',
    supportsCheck: true,
    url: (tmdbId) => `https://vidrock.net/movie/${tmdbId}`,
  },
  {
    id: 'vidsrc_pm',
    name: 'VidPrime',
    label: 'Cloud Stream',
    quality: 'FHD',
    supportsCheck: true,
    url: (tmdbId) => `https://vidsrc.pm/embed/movie/${tmdbId}`,
  },
  {
    id: 'vidsrc_su',
    name: 'VidSrc.su',
    label: 'Alt Mirror',
    quality: 'HD',
    supportsCheck: true,
    url: (tmdbId) => `https://vidsrc.su/embed/movie/${tmdbId}`,
  },
  {
    id: 'smashystream',
    name: 'Smashy',
    label: 'Regional Alt',
    quality: 'FHD',
    supportsCheck: true,
    url: (tmdbId) => `https://embed.smashystream.com/playere.php?tmdb=${tmdbId}`,
  },
  {
    id: 'vidnest',
    name: 'VidNest',
    label: 'Edge Server',
    quality: 'HD',
    supportsCheck: false,
    url: (tmdbId) => `https://vidnest.fun/movie/${tmdbId}`,
  },
];

// ── VidSrc Verified Index (latest movies JSON feed) ───────────────────────────
let vidsrcIndexMap = new Map();
let vidsrcIndexFetchedAt = 0;
let vidsrcIndexLastAttempt = 0;
let vidsrcIndexInFlight = null;
const VIDSRC_REFRESH_MS = 30 * 60 * 1000;
const VIDSRC_RETRY_COOLDOWN_MS = 5 * 60 * 1000;

export async function refreshVidSrcIndex() {
  const now = Date.now();
  if (vidsrcIndexMap.size > 0 && now - vidsrcIndexFetchedAt < VIDSRC_REFRESH_MS) {
    return vidsrcIndexMap;
  }
  if (vidsrcIndexInFlight) return vidsrcIndexInFlight;
  if (now - vidsrcIndexLastAttempt < VIDSRC_RETRY_COOLDOWN_MS) {
    return vidsrcIndexMap;
  }
  vidsrcIndexLastAttempt = now;
  vidsrcIndexInFlight = (async () => {
    try {
      const pages = await Promise.all(
        [1, 2, 3, 4, 5].map((p) =>
          fetchWithTimeout(`https://vidsrc.me/movies/latest/page-${p}.json`, 3500)
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        )
      );
      const nextMap = new Map();
      for (const page of pages) {
        for (const item of page?.result || []) {
          if (item.tmdb_id) {
            nextMap.set(String(item.tmdb_id), item);
          }
        }
      }
      if (nextMap.size > 0) {
        vidsrcIndexMap = nextMap;
        vidsrcIndexFetchedAt = Date.now();
      }
    } catch {
      // Keep existing index if refresh fails
    } finally {
      vidsrcIndexInFlight = null;
    }
    return vidsrcIndexMap;
  })();
  return vidsrcIndexInFlight;
}

export function getVidSrcIndexedMovies() {
  return Array.from(vidsrcIndexMap.values());
}

// ── Helpers ───────────────────────────────────────────────────────────────────
export async function fetchWithTimeout(url, timeoutMs = 3000, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        ...options.headers,
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function probeAutoEmbed(tmdbId) {
  try {
    const res = await fetchWithTimeout(`https://autoembed.co/movie/tmdb/${tmdbId}`, 2800);
    return { ok: res.status === 200, transient: false };
  } catch {
    return { ok: false, transient: true };
  }
}

async function probeNontonGo(tmdbId) {
  try {
    const res = await fetchWithTimeout(`https://www.nontongo.win/embed/movie/${tmdbId}`, 2800);
    if (res.status !== 200) return { ok: false, transient: res.status >= 500 || res.status === 429 };
    const html = await res.text();
    if (/not found|unavailable|no media|media does not exist/i.test(html)) return { ok: false, transient: false };
    return { ok: html.length > 5000, transient: false };
  } catch {
    return { ok: false, transient: true };
  }
}

async function probeVidLink(tmdbId) {
  try {
    const res = await fetchWithTimeout(`https://vidlink.pro/movie/${tmdbId}`, 2600);
    return res.status === 200;
  } catch {
    return false;
  }
}

async function probeSimpleStatus(url, timeoutMs = 2600) {
  try {
    const res = await fetchWithTimeout(url, timeoutMs);
    return res.status >= 200 && res.status < 400;
  } catch {
    return false;
  }
}

async function probe2Embed(tmdbId, imdbId) {
  try {
    const target = `https://www.2embed.cc/embed/${imdbId || tmdbId}`;
    const res = await fetchWithTimeout(target, 2800);
    if (res.status !== 200) return false;
    const html = await res.text();
    const title = html.match(/<title>(.*?)<\/title>/i)?.[1] || '';
    return title.length > 0 && !title.includes('2Embed.cc - Player');
  } catch {
    return false;
  }
}

/**
 * Fast availability verification used when filtering catalog/search results.
 * Verifies against real content-checking servers (AutoEmbed, NontonGo, VidSrc index)
 * so unavailable/unreleased movies are NOT shown.
 */
export async function checkMovieAvailableFast(tmdbId) {
  const key = String(tmdbId);
  if (key.startsWith('arch_')) return true;

  const cached = availabilityCache[key];
  const now = Date.now();
  if (cached) {
    const ttl = cached.available ? TTL_AVAILABLE_MS : TTL_UNAVAILABLE_MS;
    if (now - cached.checkedAt < ttl) {
      return cached.available;
    }
  }

  await refreshVidSrcIndex();
  if (vidsrcIndexMap.has(key)) {
    availabilityCache[key] = { available: true, verifiedBy: ['vidsrc_me'], checkedAt: now };
    scheduleCacheSave();
    return true;
  }

  // Probe the two strongest content-verifying servers in parallel
  const [ae, nt] = await Promise.all([probeAutoEmbed(key), probeNontonGo(key)]);

  const verifiedBy = [];
  if (ae.ok) verifiedBy.push('autoembed');
  if (nt.ok) verifiedBy.push('nontongo');

  const available = verifiedBy.length > 0;
  // Don't poison disk cache when probes failed due to network errors / timeouts
  if (available || (!ae.transient && !nt.transient)) {
    availabilityCache[key] = {
      available,
      verifiedBy,
      checkedAt: now,
    };
    scheduleCacheSave();
  }
  return available;
}

/**
 * Filter a list of TMDB movie objects so ONLY released movies with valid posters
 * that are actually available on at least one verified server are returned.
 */
export async function filterAvailableMovies(movies, maxResults = 20) {
  const today = new Date().toISOString().slice(0, 10);
  const candidates = (movies || []).filter(
    (m) =>
      m &&
      m.id &&
      m.poster_path &&
      m.release_date &&
      m.release_date <= today
  );

  if (candidates.length === 0) return [];

  // Process in batches of 10 for speed & politeness
  const verified = [];
  const batchSize = 10;
  for (let i = 0; i < candidates.length && verified.length < maxResults; i += batchSize) {
    const batch = candidates.slice(i, i + batchSize);
    const flags = await Promise.all(batch.map((m) => checkMovieAvailableFast(m.id)));
    for (let j = 0; j < batch.length; j++) {
      if (flags[j]) {
        const key = String(batch[j].id);
        verified.push({
          ...batch[j],
          available_servers: availabilityCache[key]?.verifiedBy || [],
        });
      }
    }
  }

  // Fallback to released candidates if every upstream probe temporarily failed
  if (verified.length === 0) {
    return candidates.slice(0, maxResults).map((m) => ({
      ...m,
      available_servers: [],
    }));
  }

  return verified.slice(0, maxResults);
}

/**
 * Full multi-server probe for WatchPage / MoviePage.
 * Probes all servers in parallel and sorts verified online servers first.
 */
export async function getMovieServersWithStatus(tmdbId, imdbId = null) {
  const key = String(tmdbId);

  if (key.startsWith('arch_')) {
    const identifier = key.replace(/^arch_/, '');
    return [
      {
        id: 'archive_org',
        name: 'Archive.org',
        label: 'Direct Stream',
        quality: 'HD',
        url: `https://archive.org/embed/${identifier}`,
        available: true,
        verified: true,
      },
    ];
  }

  await refreshVidSrcIndex();
  const inVidSrcIndex = vidsrcIndexMap.has(key);

  const probeResults = await Promise.all(
    STREAMING_SERVERS.map(async (srv) => {
      const embedUrl = srv.url(key, imdbId);
      let available;
      let verified;

      if (srv.id === 'autoembed') {
        const res = await probeAutoEmbed(key);
        available = res.ok;
        verified = res.ok;
      } else if (srv.id === 'nontongo') {
        const res = await probeNontonGo(key);
        available = res.ok;
        verified = res.ok;
      } else if (srv.id === 'vidlink') {
        available = await probeVidLink(key);
        verified = available;
      } else if (srv.id === '2embed') {
        available = await probe2Embed(key, imdbId);
        verified = available;
      } else if (srv.id === 'vidsrc_me') {
        available = inVidSrcIndex || (await probeSimpleStatus(`https://vidsrc.me/embed/movie?tmdb=${key}`));
        verified = inVidSrcIndex;
      } else if (srv.supportsCheck) {
        available = await probeSimpleStatus(embedUrl);
        verified = false;
      } else {
        available = true;
        verified = false;
      }

      return {
        id: srv.id,
        name: srv.name,
        label: srv.label,
        quality: srv.quality,
        url: embedUrl,
        available,
        verified,
      };
    })
  );

  // Update cache if any verified server responded
  const verifiedIds = probeResults.filter((s) => s.verified).map((s) => s.id);
  if (verifiedIds.length > 0) {
    availabilityCache[key] = {
      available: true,
      verifiedBy: verifiedIds,
      checkedAt: Date.now(),
    };
    scheduleCacheSave();
  }

  // Sort: verified first, then available, then fallback mirrors
  return probeResults.sort((a, b) => {
    if (a.verified !== b.verified) return a.verified ? -1 : 1;
    if (a.available !== b.available) return a.available ? -1 : 1;
    return 0;
  });
}

// ── TV Shows & Web Series Streaming Servers ───────────────────────────────────
export const TV_STREAMING_SERVERS = [
  {
    id: 'autoembed',
    name: 'AutoEmbed',
    label: 'Primary HD',
    quality: '1080p',
    supportsCheck: true,
    url: (tmdbId, s, e) => `https://autoembed.co/tv/tmdb/${tmdbId}-${s}-${e}`,
  },
  {
    id: 'vidlink',
    name: 'VidLink',
    label: '4K Fast',
    quality: '4K',
    supportsCheck: true,
    url: (tmdbId, s, e) => `https://vidlink.pro/tv/${tmdbId}/${s}/${e}?primaryColor=E50914&secondaryColor=141414&autoplay=true`,
  },
  {
    id: 'nontongo',
    name: 'NontonGo',
    label: 'Multi-Sub',
    quality: 'FHD',
    supportsCheck: true,
    url: (tmdbId, s, e) => `https://www.nontongo.win/embed/tv/${tmdbId}/${s}/${e}`,
  },
  {
    id: 'vidsrc_me',
    name: 'VidSrc.me',
    label: 'Global CDN',
    quality: 'FHD',
    supportsCheck: true,
    url: (tmdbId, s, e) => `https://vidsrc.me/embed/tv?tmdb=${tmdbId}&season=${s}&episode=${e}`,
  },
  {
    id: 'vidsrc_sh',
    name: 'VidSrc.sh',
    label: 'Mirror HD',
    quality: '1080p',
    supportsCheck: false,
    url: (tmdbId, s, e) => `https://vidsrc.sh/embed/tv?tmdb=${tmdbId}&season=${s}&episode=${e}`,
  },
  {
    id: '2embed',
    name: '2Embed',
    label: 'Multi-Host',
    quality: 'HD',
    supportsCheck: true,
    url: (tmdbId, s, e) => `https://www.2embed.cc/embedtv/${tmdbId}&s=${s}&e=${e}`,
  },
  {
    id: 'vidfast',
    name: 'VidFast',
    label: 'Low Latency',
    quality: '1080p',
    supportsCheck: true,
    url: (tmdbId, s, e) => `https://vidfast.pro/tv/${tmdbId}/${s}/${e}?autoPlay=true&theme=E50914`,
  },
  {
    id: 'vidzee',
    name: 'VidZee',
    label: 'Multi-Audio',
    quality: 'FHD',
    supportsCheck: true,
    url: (tmdbId, s, e) => `https://player.vidzee.wtf/embed/tv/${tmdbId}/${s}/${e}`,
  },
  {
    id: 'vidcore',
    name: 'VidCore',
    label: 'Backup HD',
    quality: 'HD',
    supportsCheck: true,
    url: (tmdbId, s, e) => `https://vidcore.net/embed/tv/${tmdbId}/${s}/${e}`,
  },
  {
    id: 'vidrock',
    name: 'VidRock',
    label: 'Stream Plus',
    quality: '1080p',
    supportsCheck: true,
    url: (tmdbId, s, e) => `https://vidrock.net/tv/${tmdbId}/${s}/${e}`,
  },
  {
    id: 'vidsrc_pm',
    name: 'VidPrime',
    label: 'Cloud Stream',
    quality: 'FHD',
    supportsCheck: true,
    url: (tmdbId, s, e) => `https://vidsrc.pm/embed/tv/${tmdbId}/${s}/${e}`,
  },
  {
    id: 'vidsrc_su',
    name: 'VidSrc.su',
    label: 'Alt Mirror',
    quality: 'HD',
    supportsCheck: true,
    url: (tmdbId, s, e) => `https://vidsrc.su/embed/tv/${tmdbId}/${s}/${e}`,
  },
  {
    id: 'smashystream',
    name: 'Smashy',
    label: 'Regional Alt',
    quality: 'FHD',
    supportsCheck: true,
    url: (tmdbId, s, e) => `https://embed.smashystream.com/playere.php?tmdb=${tmdbId}&season=${s}&episode=${e}`,
  },
  {
    id: 'vidnest',
    name: 'VidNest',
    label: 'Edge Server',
    quality: 'HD',
    supportsCheck: false,
    url: (tmdbId, s, e) => `https://vidnest.fun/tv/${tmdbId}/${s}/${e}`,
  },
];

async function probeAutoEmbedTv(tmdbId, s = 1, e = 1) {
  try {
    const res = await fetchWithTimeout(`https://autoembed.co/tv/tmdb/${tmdbId}-${s}-${e}`, 3800);
    return { ok: res.status === 200, transient: false };
  } catch {
    return { ok: false, transient: true };
  }
}

async function probeNontonGoTv(tmdbId, s = 1, e = 1) {
  try {
    const res = await fetchWithTimeout(`https://www.nontongo.win/embed/tv/${tmdbId}/${s}/${e}`, 3800);
    if (res.status !== 200) return { ok: false, transient: res.status >= 500 || res.status === 429 };
    const html = await res.text();
    if (/not found|unavailable|no media|media does not exist/i.test(html)) return { ok: false, transient: false };
    return { ok: html.length > 5000, transient: false };
  } catch {
    return { ok: false, transient: true };
  }
}

async function probeVidLinkTv(tmdbId, s = 1, e = 1) {
  try {
    const res = await fetchWithTimeout(`https://vidlink.pro/tv/${tmdbId}/${s}/${e}`, 3000);
    return res.status === 200;
  } catch {
    return false;
  }
}

async function probe2EmbedTv(tmdbId, s = 1, e = 1) {
  try {
    const res = await fetchWithTimeout(`https://www.2embed.cc/embedtv/${tmdbId}&s=${s}&e=${e}`, 3000);
    if (res.status !== 200) return false;
    const html = await res.text();
    const title = html.match(/<title>(.*?)<\/title>/i)?.[1] || '';
    return title.length > 0 && !title.includes('2Embed.cc - Player');
  } catch {
    return false;
  }
}

/**
 * Fast availability verification for TV Shows & Web Series.
 * Probes AutoEmbed & NontonGo on S01E01 and caches result.
 */
export async function checkTvAvailableFast(tmdbId) {
  const cacheKey = `tv:${tmdbId}`;
  const cached = availabilityCache[cacheKey];
  const now = Date.now();
  if (cached) {
    const ttl = cached.available ? TTL_AVAILABLE_MS : TTL_UNAVAILABLE_MS;
    if (now - cached.checkedAt < ttl) {
      return cached.available;
    }
  }

  const [ae, nt] = await Promise.all([
    probeAutoEmbedTv(tmdbId, 1, 1),
    probeNontonGoTv(tmdbId, 1, 1),
  ]);

  const verifiedBy = [];
  if (ae.ok) verifiedBy.push('autoembed');
  if (nt.ok) verifiedBy.push('nontongo');

  const available = verifiedBy.length > 0;
  if (available || (!ae.transient && !nt.transient)) {
    availabilityCache[cacheKey] = {
      available,
      verifiedBy,
      checkedAt: now,
    };
    scheduleCacheSave();
  }
  return available;
}

/**
 * Filter TV Shows / Web Series so ONLY aired series with valid posters
 * that are available on at least one verified server are returned.
 */
export async function filterAvailableTvShows(shows, maxResults = 20) {
  const today = new Date().toISOString().slice(0, 10);
  const candidates = (shows || []).filter(
    (s) =>
      s &&
      s.id &&
      s.poster_path &&
      s.first_air_date &&
      s.first_air_date <= today
  );

  if (candidates.length === 0) return [];

  const verified = [];
  const batchSize = 10;
  for (let i = 0; i < candidates.length && verified.length < maxResults; i += batchSize) {
    const batch = candidates.slice(i, i + batchSize);
    const flags = await Promise.all(batch.map((s) => checkTvAvailableFast(s.id)));
    for (let j = 0; j < batch.length; j++) {
      if (flags[j]) {
        const cacheKey = `tv:${batch[j].id}`;
        verified.push({
          ...batch[j],
          media_type: 'tv',
          title: batch[j].name || batch[j].title,
          release_date: batch[j].first_air_date || batch[j].release_date,
          available_servers: availabilityCache[cacheKey]?.verifiedBy || [],
        });
      }
    }
  }

  if (verified.length === 0) {
    return candidates.slice(0, maxResults).map((s) => ({
      ...s,
      media_type: 'tv',
      title: s.name || s.title,
      release_date: s.first_air_date || s.release_date,
      available_servers: [],
    }));
  }

  return verified.slice(0, maxResults);
}

/**
 * Full multi-server probe for TV episodes on WatchPage / TvPage.
 */
export async function getTvServersWithStatus(tmdbId, season = 1, episode = 1) {
  const key = String(tmdbId);
  const s = Math.max(1, parseInt(season, 10) || 1);
  const e = Math.max(1, parseInt(episode, 10) || 1);

  const probeResults = await Promise.all(
    TV_STREAMING_SERVERS.map(async (srv) => {
      const embedUrl = srv.url(key, s, e);
      let available;
      let verified;

      if (srv.id === 'autoembed') {
        const res = await probeAutoEmbedTv(key, s, e);
        available = res.ok;
        verified = res.ok;
      } else if (srv.id === 'nontongo') {
        const res = await probeNontonGoTv(key, s, e);
        available = res.ok;
        verified = res.ok;
      } else if (srv.id === 'vidlink') {
        available = await probeVidLinkTv(key, s, e);
        verified = available;
      } else if (srv.id === '2embed') {
        available = await probe2EmbedTv(key, s, e);
        verified = available;
      } else if (srv.supportsCheck) {
        available = await probeSimpleStatus(embedUrl);
        verified = false;
      } else {
        available = true;
        verified = false;
      }

      return {
        id: srv.id,
        name: srv.name,
        label: srv.label,
        quality: srv.quality,
        url: embedUrl,
        available,
        verified,
      };
    })
  );

  const verifiedIds = probeResults.filter((srv) => srv.verified).map((srv) => srv.id);
  if (verifiedIds.length > 0 && s === 1 && e === 1) {
    availabilityCache[`tv:${key}`] = {
      available: true,
      verifiedBy: verifiedIds,
      checkedAt: Date.now(),
    };
    scheduleCacheSave();
  }

  return probeResults.sort((a, b) => {
    if (a.verified !== b.verified) return a.verified ? -1 : 1;
    if (a.available !== b.available) return a.available ? -1 : 1;
    return 0;
  });
}
