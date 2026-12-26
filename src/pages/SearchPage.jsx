import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Search, Star, Film, ArrowLeft, X } from 'lucide-react';
import { padamApi, FALLBACK_CATEGORIES } from '../services/api';
import { getPoster, formatRating } from '../services/tmdb';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import MovieModal from '../components/MovieModal';

const TYPE_TABS = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: 'Movies' },
  { id: 'tv', label: 'Web Series & TV' },
];

const QUICK_FILTERS = [
  { label: 'Trending Movies', params: 'category=trending' },
  { label: 'Trending Web Series', params: 'category=trending-series' },
  { label: 'Malayalam Series', params: 'category=malayalam-series' },
  { label: 'English Series', params: 'category=english-series' },
  { label: 'Indian Series', params: 'category=indian-series' },
  { label: 'English Movies', params: 'lang=en&type=movie' },
  { label: 'Malayalam Movies', params: 'lang=ml&type=movie' },
  { label: 'Action', params: 'genre=28' },
  { label: 'Thriller', params: 'genre=53' },
  { label: 'Comedy', params: 'genre=35' },
];

export default function SearchPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const query = searchParams.get('q') || '';
  const genre = searchParams.get('genre') || '';
  const lang = searchParams.get('lang') || '';
  const category = searchParams.get('category') || '';
  const rawType = searchParams.get('type') || 'all';
  const type = rawType === 'trending' ? 'all' : rawType;

  const [inputValue, setInputValue] = useState(query);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setInputValue(query);
      setLoading(true);
    });
    const effectiveCategory =
      category ||
      (rawType === 'trending'
        ? 'trending'
        : !query && !genre && !lang && type === 'tv'
        ? 'trending-series'
        : !query && !genre && !lang && type === 'all'
        ? 'trending'
        : '');

    padamApi
      .search({
        q: query,
        genre,
        lang,
        type,
        category: effectiveCategory,
      })
      .then((res) => {
        if (active) setItems(res || []);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, genre, lang, category, type, rawType]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const q = inputValue.trim();
    if (q) {
      navigate(`/search?q=${encodeURIComponent(q)}${type !== 'all' ? `&type=${type}` : ''}`);
    } else {
      navigate('/search');
    }
  };

  const switchType = (nextType) => {
    const next = new URLSearchParams(searchParams);
    if (nextType === 'all') next.delete('type');
    else next.set('type', nextType);
    next.delete('category');
    navigate(`/search?${next.toString()}`);
  };

  const categoryObj = FALLBACK_CATEGORIES.find((c) => c.id === category);
  const pageTitle = query
    ? `Results for "${query}"`
    : categoryObj
    ? categoryObj.title
    : rawType === 'trending'
    ? 'Trending Now'
    : type === 'tv' && !lang && !genre
    ? 'Web Series & TV Shows'
    : lang === 'ml'
    ? 'Malayalam Cinema & Series'
    : lang === 'en'
    ? 'English Cinema & Series'
    : lang === 'ta'
    ? 'Tamil Cinema'
    : lang === 'hi'
    ? 'Hindi Cinema'
    : lang === 'te'
    ? 'Telugu Cinema'
    : genre
    ? 'Genre Results'
    : 'Explore Titles';

  return (
    <div className="min-h-screen bg-[#0a0a0a] page-enter">
      <Navbar />

      <div className="pt-24 px-4 md:px-10 max-w-7xl mx-auto pb-16">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => navigate(-1)}
            className="text-white/50 hover:text-white transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-2xl md:text-3xl font-black text-white">{pageTitle}</h1>
          {!loading && (
            <span className="text-white/40 text-xs border border-white/10 px-2.5 py-0.5 rounded-full">
              {items.length} available
            </span>
          )}
        </div>

        {/* Search Input + Media Type Tabs */}
        <div className="flex flex-col md:flex-row md:items-center gap-3 mb-5">
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-3 bg-zinc-900 border border-white/15 focus-within:border-[#E50914] rounded-xl px-4 py-2.5 flex-1 max-w-2xl transition-colors"
          >
            <Search size={17} className="text-white/45 shrink-0" />
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Search movies & web series..."
              className="flex-1 bg-transparent text-white outline-none placeholder:text-white/35 text-sm"
            />
            {inputValue && (
              <button
                type="button"
                onClick={() => {
                  setInputValue('');
                  navigate('/search');
                }}
                className="text-white/40 hover:text-white"
              >
                <X size={15} />
              </button>
            )}
            <button type="submit" className="btn-red px-4 py-1.5 rounded-lg text-xs">
              Search
            </button>
          </form>

          <div className="flex items-center gap-1.5">
            {TYPE_TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => switchType(t.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                  type === t.id
                    ? 'bg-[#E50914] border-[#E50914] text-white'
                    : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Category & Language Pills */}
        <div className="flex flex-wrap items-center gap-2 mb-8">
          {QUICK_FILTERS.map((f) => {
            const active = window.location.search.includes(f.params);
            return (
              <button
                key={f.label}
                onClick={() => navigate(`/search?${f.params}`)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#E50914] border-[#E50914] text-white'
                    : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white hover:border-white/30'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {Array.from({ length: 18 }).map((_, i) => (
              <div key={i} className="skeleton rounded-xl aspect-[2/3]" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
            <Film size={52} className="text-white/15" />
            <p className="text-white/50 text-lg">
              No movies or web series found for this query.
            </p>
            <button onClick={() => navigate('/')} className="btn-red px-6 py-2 rounded-lg text-sm">
              Browse Home
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {items.map((item) => {
              const isTv =
                item.media_type === 'tv' ||
                Boolean(item.first_air_date && !item.release_date);
              const title = item.title || item.name;
              const year = (item.release_date || item.first_air_date || '').slice(0, 4);
              return (
                <div
                  key={`${isTv ? 'tv' : 'movie'}-${item.id}`}
                  onClick={() => navigate(isTv ? `/tv/${item.id}` : `/movie/${item.id}`)}
                  className="group cursor-pointer rounded-xl overflow-hidden bg-zinc-900 hover:ring-2 hover:ring-[#E50914] transition-all shadow-lg"
                >
                  <div className="relative aspect-[2/3] bg-zinc-800">
                    <img
                      src={getPoster(item, 'w342')}
                      alt={title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => { e.target.style.opacity = '0'; }}
                    />
                    <div className="absolute top-2 left-2 flex items-center gap-1">
                      {item.original_language === 'ml' && (
                        <span className="bg-[#E50914] text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                          ML
                        </span>
                      )}
                      {isTv && (
                        <span className="bg-black/85 border border-white/25 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                          TV
                        </span>
                      )}
                    </div>
                    {item.vote_average > 0 && (
                      <div className="absolute top-2 right-2 flex items-center gap-1 bg-black/70 backdrop-blur-sm px-1.5 py-0.5 rounded">
                        <Star size={9} fill="#f5c518" color="#f5c518" />
                        <span className="text-[10px] font-bold text-[#f5c518]">
                          {formatRating(item.vote_average)}
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                        <Film size={20} color="white" />
                      </div>
                    </div>
                  </div>
                  <div className="p-2.5">
                    <p className="text-white text-xs font-semibold truncate">{title}</p>
                    <p className="text-white/40 text-[11px] mt-0.5">{year || '—'}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Footer />
      <MovieModal />
    </div>
  );
}
