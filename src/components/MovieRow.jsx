import { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import MovieCard from './MovieCard';
import { padamApi } from '../services/api';
import Interactive3DIcon from './Interactive3DIcon';

export default function MovieRow({ categoryId, title, description, icon: Icon, fetchFn, showRank = false, eager = false }) {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [inView, setInView] = useState(eager);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const sectionRef = useRef(null);
  const rowRef = useRef(null);
  const navigate = useNavigate();

  // Only fetch data when row scrolls near the viewport (cuts 30+ parallel API calls on mount)
  useEffect(() => {
    if (inView) return;
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      const id = requestAnimationFrame(() => setInView(true));
      return () => cancelAnimationFrame(id);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '420px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [inView]);

  useEffect(() => {
    if (!inView) return;
    let active = true;
    const req = categoryId
      ? padamApi.getCategoryRow(categoryId, 1)
      : fetchFn
      ? fetchFn().then((res) => res?.results || [])
      : Promise.resolve([]);
    req
      .then((res) => {
        if (active) setMovies(Array.isArray(res) ? res : []);
      })
      .catch(() => {
        if (active) setMovies([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId, inView]);

  const checkScroll = () => {
    const el = rowRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 10);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  };

  const scroll = (dir) => {
    const el = rowRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 700, behavior: 'smooth' });
    setTimeout(checkScroll, 450);
  };

  if (inView && !loading && movies.length === 0) return null;

  return (
    <section ref={sectionRef} className="relative px-4 md:px-10 py-4 group/row">
      {/* Row header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="row-title text-xl md:text-2xl font-black text-white tracking-tight flex items-center gap-3">
            {Icon && <Interactive3DIcon icon={Icon} color="#E50914" />}
            {title}
          </h2>
          {description && (
            <p className="text-xs text-white/40 mt-1 hidden sm:block">{description}</p>
          )}
        </div>
        <button
          onClick={() => navigate(categoryId ? `/search?category=${encodeURIComponent(categoryId)}` : '/search?type=all')}
          className="text-xs text-white/40 hover:text-[#E50914] transition-colors font-semibold flex items-center gap-1 group/see"
        >
          See All
          <ChevronRight size={13} className="group-hover/see:translate-x-0.5 transition-transform" />
        </button>
      </div>

      {/* Scroll wrapper */}
      <div className="relative">
        {/* Left arrow + fade */}
        <div
          className={`absolute left-0 top-0 bottom-4 z-20 flex items-center transition-opacity duration-300 ${canScrollLeft ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        >
          <div className="absolute inset-y-0 left-0 w-20 row-fade-left pointer-events-none" />
          <button
            onClick={() => scroll(-1)}
            aria-label="Scroll left"
            className="relative z-10 w-10 h-10 ml-1 bg-black/80 hover:bg-[#E50914] border border-white/10 hover:border-[#E50914] rounded-full flex items-center justify-center text-white shadow-xl transition-all duration-200 hover:scale-110 opacity-0 group-hover/row:opacity-100"
          >
            <ChevronLeft size={18} />
          </button>
        </div>

        {/* Right arrow + fade */}
        <div
          className={`absolute right-0 top-0 bottom-4 z-20 flex items-center transition-opacity duration-300 ${canScrollRight ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        >
          <div className="absolute inset-y-0 right-0 w-20 row-fade-right pointer-events-none" />
          <button
            onClick={() => scroll(1)}
            aria-label="Scroll right"
            className="relative z-10 w-10 h-10 mr-1 bg-black/80 hover:bg-[#E50914] border border-white/10 hover:border-[#E50914] rounded-full flex items-center justify-center text-white shadow-xl transition-all duration-200 hover:scale-110 opacity-0 group-hover/row:opacity-100"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        {/* Cards */}
        <div
          ref={rowRef}
          onScroll={checkScroll}
          className="flex gap-3 overflow-x-auto scrollbar-hide pb-6 pt-2 px-1"
        >
          {loading
            ? Array.from({ length: 9 }).map((_, i) => (
                <div
                  key={i}
                  className="skeleton shrink-0 rounded-xl"
                  style={{ width: 160, height: 240 }}
                />
              ))
            : movies.map((movie, i) => (
                <MovieCard
                  key={`${movie.media_type || 'movie'}-${movie.id}`}
                  movie={movie}
                  rank={showRank ? i + 1 : undefined}
                />
              ))}
        </div>
      </div>
    </section>
  );
}
