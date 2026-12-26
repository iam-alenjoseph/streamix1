import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Bookmark } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import MovieModal from '../components/MovieModal';
import { watchlistApi } from '../services/api';
import { getPoster } from '../services/tmdb';
import { useApp } from '../context/AppContext';

export default function MyListPage() {
  const navigate = useNavigate();
  const { user } = useApp();
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    let active = true;
    watchlistApi.get()
      .then((res) => {
        if (active) setMovies(res.data || []);
      })
      .catch(() => {
        if (active) setMovies([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [user, navigate]);

  return (
    <div className="min-h-screen bg-[#0a0a0a] page-enter">
      <Navbar />
      <div className="pt-24 px-4 md:px-10 max-w-7xl mx-auto pb-16">
        <div className="flex items-center gap-4 mb-8">
          <button onClick={() => navigate(-1)} className="text-white/50 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-2xl md:text-3xl font-bold text-white">🔖 My List</h1>
          {!loading && <span className="text-white/30 text-sm">{movies.length} movies</span>}
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="skeleton rounded-xl aspect-[2/3]" />
            ))}
          </div>
        ) : movies.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <Bookmark size={52} className="text-white/15" />
            <p className="text-white/40 text-lg">Your list is empty</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {movies.map((movie) => (
              <div
                key={movie.id}
                onClick={() => navigate(`/movie/${movie.id}`)}
                className="group cursor-pointer rounded-xl overflow-hidden bg-zinc-900 hover:ring-2 hover:ring-[#E50914] transition-all shadow-lg"
              >
                <div className="relative aspect-[2/3] bg-zinc-800">
                  <img
                    src={movie.poster || getPoster(movie.poster_path, 'w342')}
                    alt={movie.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    onError={(e) => { e.target.style.opacity = '0'; }}
                  />
                </div>
                <div className="p-2.5">
                  <p className="text-white text-xs font-semibold truncate">{movie.title}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <Footer />
      <MovieModal />
    </div>
  );
}
