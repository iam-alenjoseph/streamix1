import { Routes, Route, useLocation } from 'react-router-dom';
import { useState, useEffect, lazy, Suspense } from 'react';
import { AppProvider } from './context/AppContext';
import LoadingScreen from './components/LoadingScreen';
import HomePage from './pages/HomePage';

// Lazy-load secondary routes to shrink initial bundle size
const MoviePage = lazy(() => import('./pages/MoviePage'));
const TvPage = lazy(() => import('./pages/TvPage'));
const WatchPage = lazy(() => import('./pages/WatchPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const MyListPage = lazy(() => import('./pages/MyListPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const WatchTogetherInfoPage = lazy(() => import('./pages/WatchTogetherInfoPage'));
const WatchRoomPage = lazy(() => import('./pages/WatchRoomPage'));

function GlobalLoader() {
  const [fading, setFading] = useState(false);
  const [removed, setRemoved] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFading(true), 700);
    const removeTimer = setTimeout(() => setRemoved(true), 1200);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(removeTimer);
    };
  }, []);

  if (removed) return null;

  return <LoadingScreen fullScreen fading={fading} message="Preparing your stream" />;
}

export default function App() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <AppProvider>
      <GlobalLoader />
      <Suspense fallback={<LoadingScreen message="Loading page..." />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/movie/:id" element={<MoviePage />} />
          <Route path="/tv/:id" element={<TvPage />} />
          <Route path="/watch/:id" element={<WatchPage mediaType="movie" />} />
          <Route path="/watch/tv/:id" element={<WatchPage mediaType="tv" />} />
          <Route path="/watch/tv/:id/:season/:episode" element={<WatchPage mediaType="tv" />} />
          <Route path="/watch-together" element={<WatchTogetherInfoPage />} />
          <Route path="/room/:id" element={<WatchRoomPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/mylist" element={<MyListPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/admin" element={<AdminDashboard />} />
        </Routes>
      </Suspense>
    </AppProvider>
  );
}
