import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Film,
  RotateCcw,
  Maximize,
  Minimize,
  Server,
  X,
  CheckCircle2,
  SkipForward,
  Play,
} from 'lucide-react';
import { padamApi, historyApi } from '../services/api';
import { getTrailerKey } from '../services/tmdb';
import { useApp } from '../context/AppContext';

export default function WatchPage({ mediaType = 'movie' }) {
  const { id, season: seasonParam, episode: episodeParam } = useParams();
  const isTv = mediaType === 'tv';
  const season = isTv ? Math.max(1, parseInt(seasonParam, 10) || 1) : null;
  const episode = isTv ? Math.max(1, parseInt(episodeParam, 10) || 1) : null;

  const navigate = useNavigate();
  const { user } = useApp();
  const playerWrapperRef = useRef(null);

  const [item, setItem] = useState(null);
  const [servers, setServers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [serverIndex, setServerIndex] = useState(0);
  const [mode, setMode] = useState('stream'); // 'stream' | 'trailer'
  const [trailerKey, setTrailerKey] = useState(null);
  const [showPanel, setShowPanel] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [triedServers, setTriedServers] = useState(() => new Set([0]));

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setLoading(true);
      setIframeLoaded(false);
      setServerIndex(0);
      setTriedServers(new Set([0]));
      setShowPanel(false);
      setMode('stream');
    });

    const req = isTv
      ? padamApi.getTvDetails(id, season, episode)
      : padamApi.getMovieDetails(id);

    req
      .then((data) => {
        if (!active) return;
        setItem(data);
        setTrailerKey(getTrailerKey(data?.videos));
        const srvList = data?.servers || [];
        setServers(srvList);
        if (data && user) {
          historyApi
            .add(data, {
              media_type: isTv ? 'tv' : 'movie',
              season,
              episode,
              serverName: srvList[0]?.name || '',
            })
            .catch(console.error);
        }
      })
      .catch(() => {
        if (!active) return;
        setItem(null);
        setServers([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isTv, season, episode, user]);

  useEffect(() => {
    const onFsChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (showPanel) setShowPanel(false);
        else if (!document.fullscreenElement) navigate(-1);
      }
      if (e.key === 'f' || e.key === 'F') {
        if (!document.fullscreenElement) playerWrapperRef.current?.requestFullscreen().catch(() => {});
        else document.exitFullscreen().catch(() => {});
      }
      if (e.key === 's' || e.key === 'S') setShowPanel((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showPanel, navigate]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      playerWrapperRef.current?.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const switchServer = (i) => {
    setServerIndex(i);
    setIframeLoaded(false);
    setMode('stream');
    setTriedServers((prev) => new Set([...prev, i]));
    setShowPanel(false);
    if (item && servers[i] && user) {
      historyApi
        .add(item, {
          media_type: isTv ? 'tv' : 'movie',
          season,
          episode,
          serverName: servers[i].name,
        })
        .catch(console.error);
    }
  };

  const nextServer = () => {
    if (!servers.length) return;
    switchServer((serverIndex + 1) % servers.length);
  };

  const activeServer = servers[serverIndex] || null;
  const trailerUrl = trailerKey
    ? `https://www.youtube.com/embed/${trailerKey}?autoplay=1&controls=1&modestbranding=1&rel=0`
    : null;
  const embedUrl = mode === 'stream' ? activeServer?.url : trailerUrl;
  const verifiedCount = servers.filter((s) => s.verified || s.available).length;

  const seasons = isTv ? (item?.seasons || []).filter((s) => s.season_number >= 1) : [];
  const episodeCount = isTv ? item?.current_season?.episodes?.length || 20 : 0;
  const hasNextEp = isTv && episode < episodeCount;

  return (
    <div
      ref={playerWrapperRef}
      className="fixed inset-0 bg-[#050505] z-[100] flex flex-col overflow-hidden"
    >
      {/* Slim non-overlapping top bar */}
      <header className="h-12 sm:h-13 shrink-0 bg-[#0a0a0a] border-b border-white/[0.08] px-3 sm:px-5 flex items-center justify-between gap-2 z-20">
        {/* Left: Back + Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1.5 text-white/75 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 px-2.5 py-1 rounded-md text-xs font-medium transition-colors shrink-0"
          >
            <ArrowLeft size={14} />
            <span className="hidden sm:inline">Back</span>
          </button>

          <button
            onClick={() => navigate('/')}
            className="hidden md:flex items-center gap-1.5 text-xs font-black tracking-tight text-[#E50914] hover:text-white transition-colors shrink-0"
          >
            STREAMIX
          </button>

          <span className="hidden md:inline text-white/20">/</span>

          <div className="min-w-0 flex items-center gap-2">
            <p className="text-white font-semibold text-xs sm:text-sm truncate">
              {item?.title || item?.name || 'Loading...'}
            </p>
            {isTv ? (
              <span className="text-[#E50914] text-xs font-bold shrink-0">
                S{season} · E{episode}
              </span>
            ) : (
              item?.release_date && (
                <span className="text-white/35 text-xs hidden sm:inline shrink-0">
                  ({item.release_date.slice(0, 4)})
                </span>
              )
            )}
          </div>
        </div>

        {/* Right: TV Season/Ep picker + Server switcher + Reload + Fullscreen */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isTv && seasons.length > 0 && (
            <div className="hidden sm:flex items-center gap-1.5">
              <select
                value={season}
                onChange={(e) => navigate(`/watch/tv/${id}/${e.target.value}/1`)}
                className="bg-[#141414] border border-white/15 text-white text-xs rounded px-2 py-1 outline-none focus:border-[#E50914]"
                aria-label="Season"
              >
                {seasons.map((s) => (
                  <option key={s.season_number} value={s.season_number}>
                    S{s.season_number}
                  </option>
                ))}
              </select>

              <select
                value={episode}
                onChange={(e) => navigate(`/watch/tv/${id}/${season}/${e.target.value}`)}
                className="bg-[#141414] border border-white/15 text-white text-xs rounded px-2 py-1 outline-none focus:border-[#E50914]"
                aria-label="Episode"
              >
                {Array.from({ length: episodeCount }, (_, idx) => idx + 1).map((epNum) => (
                  <option key={epNum} value={epNum}>
                    E{epNum}
                  </option>
                ))}
              </select>

              {hasNextEp && (
                <button
                  onClick={() => navigate(`/watch/tv/${id}/${season}/${episode + 1}`)}
                  className="flex items-center gap-1 bg-white/[0.06] hover:bg-[#E50914] border border-white/10 hover:border-[#E50914] text-white text-[11px] font-semibold px-2 py-1 rounded transition-colors"
                  title="Next Episode"
                >
                  Next <SkipForward size={11} />
                </button>
              )}
            </div>
          )}

          {mode === 'stream' && servers.length > 0 && (
            <div className="hidden xl:flex items-center gap-1 mr-1">
              {servers.slice(0, 4).map((s, i) => {
                const isActive = i === serverIndex;
                return (
                  <button
                    key={s.id}
                    onClick={() => switchServer(i)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold transition-all border ${
                      isActive
                        ? 'bg-[#E50914] border-[#E50914] text-white'
                        : 'bg-white/[0.04] border-white/10 text-white/60 hover:text-white hover:border-white/25'
                    }`}
                  >
                    {(s.verified || s.available) && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isActive ? 'bg-white' : 'bg-[#E50914]'
                        }`}
                      />
                    )}
                    {s.name}
                  </button>
                );
              })}
            </div>
          )}

          {mode === 'stream' && (
            <button
              onClick={() => setShowPanel((v) => !v)}
              className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md font-semibold border transition-colors ${
                showPanel
                  ? 'bg-[#E50914] border-[#E50914] text-white'
                  : 'bg-white/[0.05] border-white/10 text-white/80 hover:text-white hover:border-white/25'
              }`}
              title="All Servers (S)"
            >
              <Server size={13} />
              <span>{activeServer ? activeServer.name : 'Servers'}</span>
              <span className="text-[10px] opacity-70">({verifiedCount || servers.length})</span>
            </button>
          )}

          {trailerKey && (
            <button
              onClick={() => {
                setMode((m) => (m === 'stream' ? 'trailer' : 'stream'));
                setIframeLoaded(false);
              }}
              className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded-md font-semibold border transition-colors ${
                mode === 'trailer'
                  ? 'bg-[#E50914] border-[#E50914] text-white'
                  : 'bg-white/[0.05] border-white/10 text-white/75 hover:text-white'
              }`}
            >
              <Film size={12} />
              <span className="hidden sm:inline">{mode === 'stream' ? 'Trailer' : 'Stream'}</span>
            </button>
          )}

          <button
            onClick={() => {
              setIframeLoaded(false);
              setReloadNonce((n) => n + 1);
            }}
            title="Reload player"
            className="p-1.5 rounded-md bg-white/[0.05] border border-white/10 text-white/70 hover:text-white transition-colors"
          >
            <RotateCcw size={13} />
          </button>

          <button
            onClick={toggleFullscreen}
            title="Fullscreen (F)"
            className="p-1.5 rounded-md bg-white/[0.05] border border-white/10 text-white/70 hover:text-white transition-colors"
          >
            {fullscreen ? <Minimize size={13} /> : <Maximize size={13} />}
          </button>
        </div>
      </header>

      {/* Unobstructed iframe stage */}
      <div className="flex-1 relative bg-black w-full min-h-0">
        {(loading || (!iframeLoaded && embedUrl)) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-[#050505] z-10 overflow-hidden">
            <div className="loader-aura pointer-events-none" />
            <div className="relative w-16 h-16 flex items-center justify-center z-10">
              <div className="loader-ring-outer" />
              <div className="loader-ring-inner" />
              <div className="loader-play-triangle" />
            </div>
            <div className="text-center relative z-10">
              <p className="text-white/90 text-sm font-semibold tracking-wide">
                {loading
                  ? 'Verifying available servers...'
                  : `Connecting to ${mode === 'stream' ? activeServer?.name : 'Trailer'}...`}
              </p>
              {!loading && activeServer && mode === 'stream' && (
                <p className="text-white/40 text-xs mt-1">
                  {activeServer.label} · {activeServer.quality}
                </p>
              )}
              <div className="w-36 h-[2px] rounded-full bg-white/10 overflow-hidden relative mx-auto mt-3">
                <div className="loader-progress-bar" />
              </div>
            </div>
            {!loading && servers.length > 1 && mode === 'stream' && (
              <button
                onClick={nextServer}
                className="relative z-10 flex items-center gap-1.5 text-xs px-3.5 py-1.5 rounded-md bg-white/[0.06] border border-white/10 hover:border-[#E50914] text-white/75 hover:text-white transition-colors"
              >
                <SkipForward size={13} /> Switch Server
              </button>
            )}
          </div>
        )}

        {embedUrl && !loading && (
          <iframe
            key={`${mode}-${serverIndex}-${id}-${season || 0}-${episode || 0}-${reloadNonce}`}
            src={embedUrl}
            title={mode === 'stream' ? activeServer?.name || 'Streamix Player' : 'Trailer'}
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media; gyroscope; accelerometer"
            allowFullScreen
            className="w-full h-full border-0 block"
            onLoad={() => setIframeLoaded(true)}
          />
        )}

        {!embedUrl && !loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#050505] px-6 text-center">
            <Film size={40} className="text-white/20" />
            <p className="text-white text-lg font-bold">Stream Unavailable</p>
            <p className="text-white/45 text-sm max-w-sm">
              None of the probed servers returned a playable stream for this title.
            </p>
            <div className="flex gap-3">
              {servers.length > 0 && (
                <button
                  onClick={() => setShowPanel(true)}
                  className="btn-red px-4 py-2 rounded-lg text-xs flex items-center gap-1.5"
                >
                  <Server size={13} /> Try Other Servers
                </button>
              )}
              {trailerKey && (
                <button
                  onClick={() => setMode('trailer')}
                  className="btn-info px-4 py-2 rounded-lg text-xs flex items-center gap-1.5"
                >
                  <Play size={13} /> Watch Trailer
                </button>
              )}
            </div>
          </div>
        )}

        {/* Server Drawer */}
        {showPanel && mode === 'stream' && (
          <>
            <div
              className="absolute inset-0 z-20 bg-black/50"
              onClick={() => setShowPanel(false)}
            />
            <aside
              className="absolute top-0 right-0 bottom-0 z-30 w-72 bg-[#0a0a0a] border-l border-white/10 shadow-2xl flex flex-col animate-fade-in"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Server size={14} className="text-[#E50914]" />
                  <span className="text-white text-sm font-bold">Servers ({servers.length})</span>
                </div>
                <button
                  onClick={() => setShowPanel(false)}
                  className="text-white/50 hover:text-white p-1"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto scrollbar-hide py-1">
                {servers.map((s, i) => {
                  const isActive = i === serverIndex;
                  const wasTried = triedServers.has(i) && !isActive;
                  return (
                    <button
                      key={s.id}
                      onClick={() => switchServer(i)}
                      className={`w-full flex items-center justify-between px-4 py-3 text-left border-b border-white/[0.04] transition-colors ${
                        isActive ? 'bg-[#E50914]/15' : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isActive
                                ? 'bg-[#E50914]'
                                : s.verified
                                ? 'bg-white'
                                : 'bg-white/25'
                            }`}
                          />
                          <span className="text-sm font-semibold text-white truncate">{s.name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-white/75 font-semibold">
                            {s.quality}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/40 mt-0.5 pl-4">
                          {s.verified ? 'Verified online' : s.label}
                        </p>
                      </div>

                      <div className="shrink-0 text-[11px]">
                        {isActive ? (
                          <span className="text-[#E50914] font-bold">Playing</span>
                        ) : s.verified ? (
                          <CheckCircle2 size={14} className="text-white/70" />
                        ) : wasTried ? (
                          <span className="text-white/30">Tried</span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="px-4 py-3 border-t border-white/10 text-[11px] text-white/40">
                Shortcuts: <kbd className="bg-white/10 px-1.5 py-0.5 rounded text-white/60 text-[10px]">S</kbd> servers · <kbd className="bg-white/10 px-1.5 py-0.5 rounded text-white/60 text-[10px]">F</kbd> fullscreen
              </div>
            </aside>
          </>
        )}
      </div>
    </div>
  );
}
