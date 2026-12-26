import { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Hero from '../components/Hero';
import MovieRow from '../components/MovieRow';
import Footer from '../components/Footer';
import MovieModal from '../components/MovieModal';
import { padamApi, FALLBACK_CATEGORIES } from '../services/api';

const GROUP_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'series', label: 'Web Series & TV' },
  { id: 'global', label: 'Trending' },
  { id: 'english', label: 'English' },
  { id: 'malayalam', label: 'Malayalam' },
  { id: 'indian', label: 'Indian' },
  { id: 'action', label: 'Action' },
  { id: 'thriller', label: 'Thriller' },
  { id: 'crime', label: 'Crime' },
  { id: 'sci-fi', label: 'Sci-Fi' },
  { id: 'horror', label: 'Horror' },
  { id: 'comedy', label: 'Comedy' },
  { id: 'romance', label: 'Romance' },
  { id: 'drama', label: 'Drama' },
  { id: 'animation', label: 'Animation' },
  { id: 'documentary', label: 'Documentary' },
];

export default function HomePage() {
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);
  const [activeGroup, setActiveGroup] = useState('all');

  useEffect(() => {
    padamApi
      .getCategories()
      .then((list) => {
        if (list?.length) setCategories(list);
      })
      .catch(() => {});
  }, []);

  const visibleCategories =
    activeGroup === 'all'
      ? categories
      : categories.filter((c) => c.group === activeGroup);

  return (
    <div className="min-h-screen bg-[#0a0a0a] page-enter">
      <Navbar />

      <main>
        <Hero />

        {/* Category & Series Filter Bar */}
        <div className="sticky top-14 md:top-16 z-30 bg-[#0a0a0a]/95 backdrop-blur-md border-y border-white/[0.06] px-4 md:px-10 py-3">
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide">
            {GROUP_FILTERS.map((g) => {
              const active = activeGroup === g.id;
              return (
                <button
                  key={g.id}
                  onClick={() => setActiveGroup(g.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all border ${
                    active
                      ? 'bg-[#E50914] border-[#E50914] text-white'
                      : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white hover:border-white/30'
                  }`}
                >
                  {g.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Movie & Web Series Rows */}
        <div className="relative z-10 space-y-2 pt-4 pb-8">
          {visibleCategories.map((cat, idx) => (
            <MovieRow
              key={`${activeGroup}-${cat.id}`}
              categoryId={cat.id}
              title={cat.title}
              description={cat.description}
              showRank={Boolean(cat.showRank)}
              eager={idx < 3}
            />
          ))}
        </div>

        <Footer />
      </main>

      <MovieModal />
    </div>
  );
}
