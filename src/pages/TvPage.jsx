import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Play,
  Plus,
  Check,
  Star,
  Calendar,
  ExternalLink,
  Film,
  Server,
  CheckCircle2,
  Tv,
  Clock,
} from 'lucide-react';
import { padamApi } from '../services/api';
import {
  getBackdrop,
  getPoster,
  getProfilePic,
  formatRating,
  getTrailerKey,
  IMG_BASE,
} from '../services/tmdb';
import { useApp } from '../context/AppContext';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import MovieModal from '../components/MovieModal';
import LoadingScreen from '../components/LoadingScreen';

export default function TvPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToMyList, isInMyList } = useApp();

  const [show, setShow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [episodes, setEpisodes] = useState([]);
  const [seasonLoading, setSeasonLoading] = useState(false);
  const [showTrailer, setShowTrailer] = useState(false);
  const [trailerKey, setTrailerKey] = useState(null);

  useEffect(() => {
    let active = true;
    window.scrollTo(0, 0);
    Promise.resolve().then(() => {
      if (!active) return;
      setLoading(true);
      setShowTrailer(false);
      setSelectedSeason(1);
    });
    padamApi
      .getTvDetails(id, 1, 1)
      .then((data) => {
        if (!active) return;
        setShow(data);
        setTrailerKey(getTrailerKey(data?.videos));
        setEpisodes(data?.current_season?.episodes || []);
      })
      .catch(() => {
        if (active) setShow(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleSelectSeason = async (seasonNumber) => {
    setSelectedSeason(seasonNumber);
    setSeasonLoading(true);
    try {
      const sData = await padamApi.getTvSeason(id, seasonNumber);
      setEpisodes(sData?.episodes || []);
    } catch {
      setEpisodes([]);
    } finally {
      setSeasonLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex flex-col">
        <Navbar />
        <LoadingScreen message="Loading web series..." />
      </div>
    );
  }

  if (!show) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex flex-col items-center justify-center gap-4">
        <Tv size={48} className="text-white/20" />
        <p className="text-white/60">Web series / TV show not found or unavailable.</p>
        <button onClick={() => navigate('/')} className="btn-red px-6 py-2 rounded-lg text-sm">
          Back to Home
        </button>
      </div>
    );
  }

  const inList = isInMyList(show.id);
  const title = show.name || show.title;
  const cast = show.credits?.cast?.slice(0, 12) || [];
  const creators = show.created_by?.map((c) => c.name) || [];
  const similar = show.similar?.results?.slice(0, 6) || [];
  const genres = show.genres || [];
  const imdbId = show.external_ids?.imdb_id;
  const rating = formatRating(show.vote_average);
  const year = (show.first_air_date || show.release_date || '').slice(0, 4);
  const servers = show.servers || [];
  const verifiedServers = servers.filter((s) => s.verified || s.available);
  const ottProviders = show.watch_providers_in?.flatrate || [];
  const seasons = (show.seasons || []).filter((s) => s.season_number >= 1);

  return (
    <div className="min-h-screen bg-[#0a0a0a] page-enter">
      <Navbar />

      {/* Backdrop */}
      <div className="relative w-full h-[55vh] md:h-[70vh] max-h-[780px] overflow-hidden bg-black">
        {showTrailer && trailerKey ? (
          <iframe
            src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&controls=1&modestbranding=1&rel=0`}
            title="Trailer"
            allow="autoplay; fullscreen"
            allowFullScreen
            className="absolute inset-0 w-full h-full border-0"
          />
        ) : (
          <>
            <img
              src={getBackdrop(show, 'w1280')}
              alt={title}
              className="w-full h-full object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0a] via-[#0a0a0a]/60 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-transparent to-black/35" />
          </>
        )}

        <button
          onClick={() => navigate(-1)}
          className="absolute top-20 left-4 md:left-10 z-20 flex items-center gap-1.5 text-white/80 hover:text-white bg-black/60 backdrop-blur-sm border border-white/15 px-3 py-1.5 rounded-full text-sm font-medium transition-colors"
        >
          <ArrowLeft size={15} /> Back
        </button>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 md:px-10 -mt-32 relative z-10 pb-16">
        <div className="flex flex-col md:flex-row gap-8 md:gap-12 items-start">
          {/* Poster */}
          <div className="shrink-0 w-40 sm:w-48 md:w-56 mx-auto md:mx-0">
            <img
              src={getPoster(show, 'w342')}
              alt={title}
              className="w-full rounded-xl shadow-2xl border border-white/10 bg-[#111]"
            />
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="bg-[#E50914] text-white text-[10px] font-bold px-2.5 py-0.5 rounded uppercase tracking-wider">
                Web Series / TV
              </span>
              {show.number_of_seasons > 0 && (
                <span className="text-xs text-white/55">
                  {show.number_of_seasons} Season{show.number_of_seasons > 1 ? 's' : ''} · {show.number_of_episodes} Episodes
                </span>
              )}
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mb-2 leading-tight">
              {title}
            </h1>
            {show.tagline && (
              <p className="text-white/45 italic text-base mb-4">"{show.tagline}"</p>
            )}

            <div className="flex flex-wrap items-center gap-2.5 mb-5">
              {show.vote_average > 0 && (
                <span className="rating-badge text-sm px-3 py-1">
                  <Star size={13} fill="#f5c518" /> {rating}
                </span>
              )}
              {year && (
                <span className="text-white/65 flex items-center gap-1 text-xs border border-white/15 px-2.5 py-1 rounded-full">
                  <Calendar size={12} /> {year}
                </span>
              )}
              {verifiedServers.length > 0 && (
                <span className="flex items-center gap-1 text-xs bg-[#E50914]/15 border border-[#E50914]/40 text-white px-2.5 py-1 rounded-full font-semibold">
                  <CheckCircle2 size={12} className="text-[#E50914]" />
                  {verifiedServers.length} Servers Ready
                </span>
              )}
              {imdbId && (
                <a
                  href={`https://www.imdb.com/title/${imdbId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#f5c518] font-bold text-xs border border-[#f5c518]/50 px-2.5 py-1 rounded-md hover:bg-[#f5c518]/10 transition-colors flex items-center gap-1"
                >
                  IMDb <ExternalLink size={11} />
                </a>
              )}
            </div>

            {genres.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-5">
                {genres.map((g) => (
                  <button
                    key={g.id || g.name}
                    onClick={() => g.id && navigate(`/search?type=tv&genre=${g.id}`)}
                    className="text-xs text-white/80 bg-white/10 hover:bg-white/15 border border-white/10 hover:border-[#E50914] px-3 py-1 rounded-full transition-colors"
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-3 mb-6">
              <button
                onClick={() => navigate(`/watch/tv/${show.id}/${selectedSeason}/1`)}
                className="btn-play flex items-center gap-2 px-7 py-2.5 rounded-lg text-base"
              >
                <Play size={18} fill="black" /> Play S{selectedSeason} E1
              </button>

              {trailerKey && (
                <button
                  onClick={() => setShowTrailer((v) => !v)}
                  className="btn-info flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm"
                >
                  <Film size={16} /> {showTrailer ? 'Hide Trailer' : 'Watch Trailer'}
                </button>
              )}

              <button
                onClick={() => addToMyList(show.id)}
                className={`btn-icon flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm ${inList ? 'bg-white/15' : ''}`}
              >
                {inList ? <Check size={16} /> : <Plus size={16} />}
                {inList ? 'In My List' : 'My List'}
              </button>
            </div>

            <p className="text-white/80 text-sm md:text-base leading-relaxed mb-6 max-w-2xl">
              {show.overview || 'No description available.'}
            </p>

            {/* Servers */}
            {servers.length > 0 && (
              <div className="mb-6">
                <p className="text-xs uppercase tracking-wider text-white/40 font-semibold mb-2 flex items-center gap-1.5">
                  <Server size={12} className="text-[#E50914]" /> Streaming Servers
                </p>
                <div className="flex flex-wrap gap-2">
                  {servers.slice(0, 8).map((s) => (
                    <button
                      key={s.id}
                      onClick={() => navigate(`/watch/tv/${show.id}/${selectedSeason}/1`)}
                      className={`text-xs px-2.5 py-1 rounded border transition-colors flex items-center gap-1.5 ${
                        s.verified || s.available
                          ? 'bg-white/[0.05] border-white/20 text-white hover:border-[#E50914]'
                          : 'bg-transparent border-white/10 text-white/35'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          s.verified ? 'bg-[#E50914]' : s.available ? 'bg-white/70' : 'bg-white/20'
                        }`}
                      />
                      {s.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {ottProviders.length > 0 && (
              <div className="mb-6">
                <p className="text-xs uppercase tracking-wider text-white/40 font-semibold mb-2">
                  OTT Platforms (India)
                </p>
                <div className="flex flex-wrap gap-2">
                  {ottProviders.map((p) => (
                    <span
                      key={p.provider_id}
                      className="text-xs px-2.5 py-1 rounded bg-white/[0.04] border border-white/10 text-white/75"
                    >
                      {p.provider_name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
              {creators.length > 0 && (
                <div>
                  <p className="text-white/35 mb-1">Created By</p>
                  <p className="text-white/85 font-medium">{creators.join(', ')}</p>
                </div>
              )}
              {show.original_language && (
                <div>
                  <p className="text-white/35 mb-1">Language</p>
                  <p className="text-white/85 font-medium uppercase">{show.original_language}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Seasons & Episodes */}
        {seasons.length > 0 && (
          <div className="mt-14">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <span className="w-1 h-5 bg-[#E50914] rounded-full" /> Episodes
              </h2>

              <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide">
                {seasons.map((s) => (
                  <button
                    key={s.season_number}
                    onClick={() => handleSelectSeason(s.season_number)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                      selectedSeason === s.season_number
                        ? 'bg-[#E50914] border-[#E50914] text-white'
                        : 'bg-white/[0.04] border-white/10 text-white/65 hover:text-white hover:border-white/30'
                    }`}
                  >
                    Season {s.season_number}
                  </button>
                ))}
              </div>
            </div>

            {seasonLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="skeleton h-28 rounded-xl" />
                ))}
              </div>
            ) : episodes.length === 0 ? (
              <p className="text-white/45 text-sm">No episodes listed for this season.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {episodes.map((ep) => (
                  <div
                    key={ep.id || ep.episode_number}
                    onClick={() => navigate(`/watch/tv/${show.id}/${selectedSeason}/${ep.episode_number}`)}
                    className="group cursor-pointer rounded-xl overflow-hidden bg-zinc-900 border border-white/10 hover:border-[#E50914] transition-all flex flex-col"
                  >
                    <div className="relative aspect-video bg-[#141414] overflow-hidden">
                      {ep.still_path ? (
                        <img
                          src={`${IMG_BASE}/w500${ep.still_path}`}
                          alt={ep.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/20">
                          <Tv size={28} />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <div className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center">
                          <Play size={16} fill="black" className="ml-0.5" />
                        </div>
                      </div>
                      <span className="absolute top-2 left-2 bg-black/80 border border-white/15 text-white text-[10px] font-bold px-2 py-0.5 rounded">
                        E{String(ep.episode_number).padStart(2, '0')}
                      </span>
                      {ep.runtime > 0 && (
                        <span className="absolute bottom-2 right-2 bg-black/80 text-white/75 text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1">
                          <Clock size={9} /> {ep.runtime}m
                        </span>
                      )}
                    </div>
                    <div className="p-3">
                      <p className="text-white text-sm font-semibold truncate">
                        {ep.episode_number}. {ep.name || `Episode ${ep.episode_number}`}
                      </p>
                      {ep.overview && (
                        <p className="text-white/45 text-xs mt-1 line-clamp-2">{ep.overview}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Cast */}
        {cast.length > 0 && (
          <div className="mt-14">
            <h2 className="text-xl font-bold text-white mb-5 flex items-center gap-2">
              <span className="w-1 h-5 bg-[#E50914] rounded-full" /> Cast
            </h2>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-4">
              {cast.map((actor) => (
                <div key={actor.id} className="cast-card text-center">
                  <div className="w-full aspect-square rounded-xl overflow-hidden bg-zinc-800 border border-white/10 mb-2">
                    {actor.profile_path ? (
                      <img
                        src={getProfilePic(actor.profile_path, 'w185')}
                        alt={actor.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white/30 text-xl font-bold">
                        {actor.name?.[0]}
                      </div>
                    )}
                  </div>
                  <p className="text-white text-xs font-semibold truncate">{actor.name}</p>
                  <p className="text-white/40 text-[10px] truncate mt-0.5">{actor.character}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Similar Verified Series */}
        {similar.length > 0 && (
          <div className="mt-14">
            <h2 className="text-xl font-bold text-white mb-5 flex items-center gap-2">
              <span className="w-1 h-5 bg-[#E50914] rounded-full" /> More Like This
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
              {similar.map((m) => (
                <div
                  key={m.id}
                  onClick={() => navigate(`/tv/${m.id}`)}
                  className="group cursor-pointer rounded-xl overflow-hidden bg-zinc-900 hover:ring-2 hover:ring-[#E50914] transition-all shadow-lg"
                >
                  <div className="relative aspect-[2/3] bg-zinc-800">
                    <img
                      src={getPoster(m, 'w185')}
                      alt={m.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => { e.target.style.display = 'none'; }}
                    />
                  </div>
                  <div className="p-2">
                    <p className="text-white text-xs font-semibold truncate">{m.title}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <Footer />
      <MovieModal />
    </div>
  );
}
