import { useState, useEffect, useRef } from 'react';
import { X, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { tmdb, getPoster } from '../../services/tmdb';

export default function MovieSelectorModal({ isOpen, onClose, onSelect }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      const id = requestAnimationFrame(() => {
        setQuery('');
        setResults([]);
      });
      return () => cancelAnimationFrame(id);
    }
  }, [isOpen]);

  useEffect(() => {
    clearTimeout(debounceRef.current);
    if (!query.trim()) {
      const id = requestAnimationFrame(() => setResults([]));
      return () => cancelAnimationFrame(id);
    }

    let active = true;
    debounceRef.current = setTimeout(async () => {
      if (active) setLoading(true);
      try {
        // We only want movies for the watch room right now
        const res = await tmdb.search(query, 1);
        const movies = (res.results || []).filter(item => !item.media_type || item.media_type === 'movie');
        if (active) setResults(movies.slice(0, 10));
      } catch (e) {
        console.error("Search failed", e);
        if (active) setResults([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 400);

    return () => {
      active = false;
      clearTimeout(debounceRef.current);
    };
  }, [query]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        />
        
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-2xl bg-zinc-950 border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 shrink-0">
            <h2 className="text-xl font-bold text-white">Change Movie</h2>
            <button onClick={onClose} className="text-white/50 hover:text-white p-1 rounded-full hover:bg-white/10 transition">
              <X size={20} />
            </button>
          </div>

          {/* Search Input */}
          <div className="p-6 shrink-0">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" size={18} />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search for a movie..."
                className="w-full bg-white/5 border border-white/10 rounded-xl pl-12 pr-4 py-4 text-white focus:outline-none focus:border-[#E50914] transition-colors"
              />
            </div>
          </div>

          {/* Results */}
          <div className="flex-1 overflow-y-auto px-6 pb-6 scrollbar-hide">
            {loading ? (
              <div className="flex justify-center py-8">
                <div className="w-8 h-8 rounded-full border-2 border-[#E50914]/20 border-t-[#E50914] animate-spin" />
              </div>
            ) : results.length > 0 ? (
              <div className="grid gap-3">
                {results.map(movie => (
                  <div
                    key={movie.id}
                    onClick={() => {
                      onSelect(movie);
                      onClose();
                    }}
                    className="flex items-center gap-4 p-3 rounded-xl hover:bg-white/5 cursor-pointer transition-colors border border-transparent hover:border-white/10"
                  >
                    <img 
                      src={getPoster(movie.poster_path, 'w92')} 
                      alt={movie.title}
                      className="w-12 h-16 object-cover rounded shadow bg-zinc-900"
                      onError={(e) => e.target.style.display = 'none'}
                    />
                    <div>
                      <h3 className="text-white font-bold">{movie.title}</h3>
                      <p className="text-white/50 text-sm mt-0.5">
                        {movie.release_date?.slice(0, 4)} 
                        {movie.vote_average > 0 && ` • ★ ${movie.vote_average.toFixed(1)}`}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : query.trim() ? (
              <div className="text-center py-8 text-white/50">
                No movies found for "{query}"
              </div>
            ) : (
              <div className="text-center py-8 text-white/30">
                Type a movie name to search
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
