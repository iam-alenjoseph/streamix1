import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi, watchlistApi } from '../services/api';

const AppContext = createContext();

export function AppProvider({ children }) {
  // ── Auth ──────────────────────────────────────────────────────────
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('streamflix_token');
    if (token) {
      authApi.me()
        .then(res => {
            if (res.success) setUser(res.data);
        })
        .catch(err => {
            console.error('Failed to restore session', err);
            localStorage.removeItem('streamflix_token');
        })
        .finally(() => setAuthLoading(false));
    } else {
      setAuthLoading(false);
    }
  }, []);

  const login = async (email, password) => {
      const res = await authApi.login(email, password);
      if (res.success) {
          localStorage.setItem('streamflix_token', res.data.id);
          setUser(res.data);
          loadWatchlist();
      }
      return res;
  };

  const logout = async () => {
      await authApi.logout();
      setUser(null);
      setMyList([]);
  };

  // ── Watchlist ─────────────────────────────────────────────────────
  const [myList, setMyList] = useState([]);

  const loadWatchlist = useCallback(async () => {
      if (!user) {
          setMyList([]);
          return;
      }
      try {
          const res = await watchlistApi.get();
          if (res.success) {
              setMyList(res.data.map(m => m.id));
          }
      } catch (err) {
          console.error("Failed to load watchlist", err);
      }
  }, [user]);

  useEffect(() => {
      if (user) {
          loadWatchlist();
      }
  }, [user, loadWatchlist]);

  const addToMyList = useCallback(async (movieId) => {
    if (!user) {
        alert("Please login first to add to your watchlist!");
        return;
    }
    const isAdding = !myList.includes(movieId);
    
    // Optimistic UI update
    setMyList((prev) =>
      isAdding ? [...prev, movieId] : prev.filter((id) => id !== movieId)
    );

    try {
        if (isAdding) {
            await watchlistApi.add(movieId);
        } else {
            await watchlistApi.remove(movieId);
        }
    } catch (e) {
        console.error("Watchlist error", e);
        // Revert on error
        setMyList((prev) =>
          isAdding ? prev.filter((id) => id !== movieId) : [...prev, movieId]
        );
    }
  }, [myList, user]);

  const isInMyList = useCallback((movieId) => myList.includes(movieId), [myList]);

  // ── Search ────────────────────────────────────────────────────────
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  // ── Movie Modal ───────────────────────────────────────────────────
  const [selectedMovie, setSelectedMovie] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const openModal = useCallback((movie) => {
    setSelectedMovie(movie);
    setIsModalOpen(true);
    document.body.style.overflow = 'hidden';
  }, []);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
    setSelectedMovie(null);
    document.body.style.overflow = '';
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        login,
        logout,
        myList,
        addToMyList,
        isInMyList,
        isSearchOpen,
        setIsSearchOpen,
        searchQuery,
        setSearchQuery,
        searchResults,
        setSearchResults,
        searchLoading,
        setSearchLoading,
        selectedMovie,
        isModalOpen,
        openModal,
        closeModal,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
