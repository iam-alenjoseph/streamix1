import { useState, useRef, useCallback, useEffect } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Users,
  Settings,
  Copy,
  Check,
  Phone,
  Server,
  GripHorizontal,
  Maximize,
  Minimize,
  Video,
  Mic,
  MicOff,
  MessageSquare,
  X,
  PanelRightOpen,
} from 'lucide-react';
import { useRoom } from '../hooks/useRoom';
import { useWebRTC } from '../hooks/useWebRTC';
import { FALLBACK_SERVERS, TV_FALLBACK_SERVERS } from '../services/api';
import VideoCall from '../components/WatchRoom/VideoCall';
import RoomChat from '../components/WatchRoom/RoomChat';
import ParticipantList from '../components/WatchRoom/ParticipantList';
import MovieSelectorModal from '../components/WatchRoom/MovieSelectorModal';
import LoadingScreen from '../components/LoadingScreen';

const DOCKED_HEIGHTS = {
  compact: 128,
  normal: 215,
  large: 340,
};

const PIP_DIMS = {
  compact: { width: 156, height: 104 },
  normal: { width: 224, height: 148 },
  large: { width: 300, height: 196 },
};

const SIZE_ORDER = ['compact', 'normal', 'large'];

export default function WatchRoomPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const initialMovie = location.state?.initialMovie || null;
  const roomRef = useRef(null);

  const {
    peer,
    myPeerId,
    localUser,
    participants,
    messages,
    movie,
    isHost,
    connectionState,
    roomError,
    sendChatMessage,
    changeMovie,
  } = useRoom(id, initialMovie);

  const isMobileInit = typeof window !== 'undefined' && window.innerWidth < 1024;

  // 'docked' = sidebar with call + chat | 'pip' = fullscreen movie + floating video | 'icon' = fullscreen movie + corner icon
  const [sidebarOpen, setSidebarOpen] = useState(!isMobileInit);
  const [callMode, setCallMode] = useState(isMobileInit ? 'pip' : 'docked');
  const [callActive, setCallActive] = useState(true);
  const [callSize, setCallSize] = useState(isMobileInit ? 'compact' : 'normal');
  const [customCallHeight, setCustomCallHeight] = useState(null);

  // Floating PiP position (bottom/right offset so it stays responsive on mobile rotation)
  const [pipPos, setPipPos] = useState({ right: 14, bottom: 18 });
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [copied, setCopied] = useState(false);
  const [serverIndex, setServerIndex] = useState(0);
  const [activeTab, setActiveTab] = useState('chat');
  const [isMovieSelectorOpen, setIsMovieSelectorOpen] = useState(false);
  const [seenMsgCount, setSeenMsgCount] = useState(0);

  const dragStartRef = useRef(null);
  const pipDragRef = useRef(null);

  const {
    localStream,
    remoteStreams,
    micEnabled,
    cameraEnabled,
    toggleMic,
    toggleCamera,
    mediaError,
  } = useWebRTC(peer, participants, { callActive });

  // Track browser fullscreen state
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      roomRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleCycleSize = useCallback(() => {
    setCustomCallHeight(null);
    setCallSize((prev) => SIZE_ORDER[(SIZE_ORDER.indexOf(prev) + 1) % SIZE_ORDER.length]);
  }, []);

  // Drag handle to resize docked video call height
  const handleResizePointerDown = useCallback(
    (e) => {
      e.preventDefault();
      const startHeight = customCallHeight ?? DOCKED_HEIGHTS[callSize];
      dragStartRef.current = { startY: e.clientY, startHeight };

      const onMove = (moveEvent) => {
        if (!dragStartRef.current) return;
        const delta = moveEvent.clientY - dragStartRef.current.startY;
        const next = Math.min(480, Math.max(96, dragStartRef.current.startHeight + delta));
        setCustomCallHeight(next);
      };

      const onUp = () => {
        dragStartRef.current = null;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [callSize, customCallHeight]
  );

  // Touch & mouse drag for floating PiP video window
  const handlePipDragStart = useCallback(
    (e) => {
      e.preventDefault();
      pipDragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        startRight: pipPos.right,
        startBottom: pipPos.bottom,
      };
      const dims = PIP_DIMS[callSize];

      const onMove = (moveEvent) => {
        if (!pipDragRef.current) return;
        const dx = moveEvent.clientX - pipDragRef.current.startX;
        const dy = moveEvent.clientY - pipDragRef.current.startY;
        const maxRight = Math.max(8, window.innerWidth - dims.width - 8);
        const maxBottom = Math.max(8, window.innerHeight - dims.height - 64);
        const nextRight = Math.min(maxRight, Math.max(8, pipDragRef.current.startRight - dx));
        const nextBottom = Math.min(maxBottom, Math.max(8, pipDragRef.current.startBottom - dy));
        setPipPos({ right: nextRight, bottom: nextBottom });
      };

      const onUp = () => {
        pipDragRef.current = null;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [pipPos, callSize]
  );

  const openSidebar = (tab = 'chat') => {
    setActiveTab(tab);
    setSidebarOpen(true);
    if (tab === 'chat') setSeenMsgCount(messages.length);
    if (callActive && callMode === 'docked') return;
    if (callActive && callMode === 'icon') setCallMode('pip');
  };

  const closeSidebarToFullscreen = () => {
    setSidebarOpen(false);
    setSeenMsgCount(messages.length);
    if (callMode === 'docked') setCallMode(callActive ? 'pip' : 'icon');
  };

  const handleMinimizeToIcon = () => {
    setCallMode('icon');
    setSidebarOpen(false);
    setSeenMsgCount(messages.length);
  };

  const handleEndCall = () => {
    setCallActive(false);
    setCallMode('icon');
  };

  const handleStartOrShowCall = () => {
    if (!callActive) {
      setCallActive(true);
    }
    setCallMode(sidebarOpen ? 'docked' : 'pip');
  };

  const handleTogglePip = () => {
    if (callMode === 'pip') {
      setSidebarOpen(true);
      setCallMode('docked');
    } else {
      setSidebarOpen(false);
      setCallMode('pip');
    }
  };

  const handleCopyInvite = () => {
    const code = (id || '').trim().toUpperCase();
    const link = `${window.location.origin}${window.location.pathname}#/room/${code}`;
    navigator.clipboard.writeText(link).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (connectionState === 'connecting') {
    return <LoadingScreen message="Connecting to watch room..." />;
  }

  if (connectionState === 'error') {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex flex-col items-center justify-center px-6 text-center gap-4">
        <div className="text-[#E50914] text-xl font-bold">⚠️ {roomError}</div>
        <div className="flex gap-3">
          <button
            onClick={() => navigate('/watch-together')}
            className="btn-info px-5 py-2 rounded-lg text-sm"
          >
            Try Another Code
          </button>
          <button onClick={() => navigate('/')} className="btn-red px-5 py-2 rounded-lg text-sm">
            Go Home
          </button>
        </div>
      </div>
    );
  }

  const isTv =
    movie?.media_type === 'tv' || Boolean(movie?.first_air_date && !movie?.release_date);
  const servers = isTv ? TV_FALLBACK_SERVERS : FALLBACK_SERVERS;
  const activeServer = servers[serverIndex % servers.length];
  const embedUrl = movie
    ? isTv
      ? activeServer.url(movie.id, 1, 1)
      : activeServer.url(movie.id, movie?.external_ids?.imdb_id)
    : null;

  const participantCount = Object.keys(participants).length;
  const dockedCallHeight = customCallHeight ?? DOCKED_HEIGHTS[callSize];
  const pipDims = PIP_DIMS[callSize];
  const unreadCount = !sidebarOpen || activeTab !== 'chat' ? Math.max(0, messages.length - seenMsgCount) : 0;

  return (
    <div
      ref={roomRef}
      className="min-h-screen bg-black flex flex-col h-screen h-[100dvh] overflow-hidden text-white font-sans relative"
    >
      {/* Top Navigation */}
      <header className="h-12 sm:h-14 shrink-0 bg-zinc-950/95 border-b border-white/10 flex items-center justify-between px-2.5 sm:px-5 gap-2 z-30">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            onClick={() => navigate('/')}
            className="text-white/75 hover:text-white transition-colors p-1 shrink-0"
            title="Leave room"
          >
            <ArrowLeft size={19} />
          </button>
          <span className="font-bold text-base tracking-wide text-[#E50914] hidden md:inline">
            STREAMIX
          </span>
          <span className="text-white/25 hidden md:inline">|</span>
          <span className="text-xs font-semibold bg-white/10 px-2 py-1 rounded-md truncate">
            {(id || '').toUpperCase()}
          </span>
          <button
            onClick={handleCopyInvite}
            title="Copy invite link"
            className="text-xs bg-white/10 hover:bg-white/20 px-2 py-1 rounded-md flex items-center gap-1 transition-colors shrink-0"
          >
            {copied ? <Check size={13} className="text-green-400" /> : <Copy size={13} />}
            <span className="hidden sm:inline">{copied ? 'Copied' : 'Invite'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {movie && (
            <button
              onClick={() => setServerIndex((i) => (i + 1) % servers.length)}
              title={`Switch server (${activeServer.name})`}
              className="h-8 text-xs bg-white/10 hover:bg-white/20 px-2.5 rounded-full transition-colors flex items-center gap-1.5"
            >
              <Server size={13} className="text-[#E50914]" />
              <span className="hidden md:inline">{activeServer.name}</span>
            </button>
          )}

          {isHost && (
            <button
              onClick={() => setIsMovieSelectorOpen(true)}
              className="h-8 text-xs bg-white/10 hover:bg-white/20 px-2.5 rounded-full transition-colors flex items-center gap-1"
              title="Change movie"
            >
              <Settings size={13} />
              <span className="hidden md:inline">Title</span>
            </button>
          )}

          {/* Toggle Sidebar / Chat */}
          <button
            onClick={() => (sidebarOpen ? closeSidebarToFullscreen() : openSidebar('chat'))}
            className={`relative h-8 px-2.5 rounded-full transition-colors flex items-center gap-1.5 text-xs font-semibold ${
              sidebarOpen
                ? 'bg-[#E50914] text-white'
                : 'bg-white/10 hover:bg-white/20 text-white/85'
            }`}
            title={sidebarOpen ? 'Hide panel for full screen movie' : 'Open chat & people'}
          >
            {sidebarOpen ? <PanelRightOpen size={13} /> : <MessageSquare size={13} />}
            <span className="hidden sm:inline">{sidebarOpen ? 'Hide' : 'Chat'}</span>
            {unreadCount > 0 && !sidebarOpen && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#E50914] text-[9px] font-bold flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* True Fullscreen toggle */}
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen movie'}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
          >
            {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 relative">
        {/* Movie / Series Player (expands to 100% when sidebar is closed!) */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#0a0a0a] relative">
          {embedUrl ? (
            <iframe
              key={`${movie.id}-${serverIndex}`}
              src={embedUrl}
              title={movie.title || movie.name || 'Watch Together Player'}
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
              className="w-full h-full border-0 block"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
              <p className="text-white/50 mb-4">No title selected.</p>
              {isHost ? (
                <button
                  onClick={() => setIsMovieSelectorOpen(true)}
                  className="btn-red px-6 py-2 rounded-lg"
                >
                  Select a Movie
                </button>
              ) : (
                <p className="text-sm text-white/30">Waiting for host to select a title...</p>
              )}
            </div>
          )}

          {/* ── FLOATING DRAGGABLE PiP VIDEO WINDOW (over fullscreen movie) ── */}
          {!sidebarOpen && callActive && callMode === 'pip' && (
            <div
              style={{
                width: pipDims.width,
                height: pipDims.height,
                maxWidth: 'calc(100vw - 16px)',
                maxHeight: 'calc(100dvh - 72px)',
                right: pipPos.right,
                bottom: pipPos.bottom,
              }}
              className="fixed z-40 rounded-2xl overflow-hidden bg-black border border-white/20 shadow-2xl shadow-black/80 transition-[width,height] duration-150"
            >
              <VideoCall
                myPeerId={myPeerId}
                localUser={localUser}
                participants={participants}
                localStream={localStream}
                remoteStreams={remoteStreams}
                micEnabled={micEnabled}
                cameraEnabled={cameraEnabled}
                toggleMic={toggleMic}
                toggleCamera={toggleCamera}
                mediaError={mediaError}
                callSize={callSize}
                isPip={true}
                onCycleSize={handleCycleSize}
                onTogglePip={handleTogglePip}
                onMinimize={handleMinimizeToIcon}
                onCloseCall={handleEndCall}
                onDragPointerDown={handlePipDragStart}
              />
            </div>
          )}

          {/* ── FRIENDLY FLOATING ICON PILL (when minimized / closed to watch fullscreen) ── */}
          {!sidebarOpen && callMode === 'icon' && (
            <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 bg-zinc-950/90 backdrop-blur-md border border-white/15 rounded-full p-1.5 shadow-2xl">
              {/* Tap Video / Call icon to see & talk to friends */}
              <button
                onClick={handleStartOrShowCall}
                title={callActive ? 'Show friends video call' : 'Join video & audio call'}
                className={`relative h-10 px-3 rounded-full flex items-center gap-2 text-xs font-semibold transition-all active:scale-95 ${
                  callActive
                    ? 'bg-white/10 hover:bg-white/20 text-white'
                    : 'bg-[#E50914] hover:bg-[#b20710] text-white'
                }`}
              >
                {callActive ? (
                  <>
                    <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                    <Video size={16} />
                    <span className="hidden sm:inline">Call</span>
                  </>
                ) : (
                  <>
                    <Phone size={15} />
                    <span>Join</span>
                  </>
                )}
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-black/50 text-[10px] font-bold flex items-center justify-center">
                  {participantCount}
                </span>
              </button>

              {/* Quick Mic toggle right on the corner pill so you can talk while watching fullscreen */}
              {callActive && (
                <button
                  onClick={toggleMic}
                  title={micEnabled ? 'Mute mic' : 'Unmute mic to talk'}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-all active:scale-95 ${
                    micEnabled
                      ? 'bg-white/15 hover:bg-white/25 text-white'
                      : 'bg-[#E50914] text-white'
                  }`}
                >
                  {micEnabled ? <Mic size={16} /> : <MicOff size={16} />}
                </button>
              )}

              {/* Quick Chat icon */}
              <button
                onClick={() => openSidebar('chat')}
                title="Open chat"
                className="relative w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all active:scale-95"
              >
                <MessageSquare size={16} />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#E50914] text-[9px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Right / Bottom Docked Social Sidebar (only when sidebarOpen is true) */}
        {sidebarOpen && (
          <aside className="w-full lg:w-96 flex flex-col shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 bg-zinc-950/95 max-h-[52vh] lg:max-h-full z-20">
            {/* Compact Sidebar Header for Mobile Close */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 shrink-0 lg:hidden">
              <div className="flex items-center gap-2 text-xs text-white/70 font-semibold">
                <Users size={13} className="text-[#E50914]" />
                <span>Watch Party ({participantCount})</span>
              </div>
              <button
                onClick={closeSidebarToFullscreen}
                className="flex items-center gap-1 text-[11px] font-semibold bg-white/10 hover:bg-white/20 px-2.5 py-1 rounded-full transition-colors"
              >
                <X size={12} /> Full Movie
              </button>
            </div>

            {/* Docked Video Call Area */}
            {callActive && callMode === 'docked' ? (
              <>
                <div
                  style={{ height: dockedCallHeight }}
                  className="shrink-0 bg-black overflow-hidden relative transition-[height] duration-150"
                >
                  <VideoCall
                    myPeerId={myPeerId}
                    localUser={localUser}
                    participants={participants}
                    localStream={localStream}
                    remoteStreams={remoteStreams}
                    micEnabled={micEnabled}
                    cameraEnabled={cameraEnabled}
                    toggleMic={toggleMic}
                    toggleCamera={toggleCamera}
                    mediaError={mediaError}
                    callSize={callSize}
                    isPip={false}
                    onCycleSize={handleCycleSize}
                    onTogglePip={handleTogglePip}
                    onMinimize={handleMinimizeToIcon}
                    onCloseCall={handleEndCall}
                  />
                </div>

                {/* Drag-to-resize handle */}
                <div
                  onPointerDown={handleResizePointerDown}
                  title="Drag to resize call panel"
                  className="h-3.5 shrink-0 bg-zinc-900 hover:bg-[#E50914]/40 border-y border-white/10 cursor-row-resize flex items-center justify-center transition-colors select-none touch-none"
                >
                  <GripHorizontal size={15} className="text-white/40" />
                </div>
              </>
            ) : (
              /* Friendly Join/Show Call strip inside sidebar when call is ended or floated */
              <div className="px-3 py-2.5 border-b border-white/10 bg-black/50 flex items-center justify-between gap-2 shrink-0">
                <span className="text-xs text-white/60 flex items-center gap-1.5 truncate">
                  {callActive ? (
                    <>
                      <span className="w-2 h-2 rounded-full bg-green-400" />
                      Call is floating over movie
                    </>
                  ) : (
                    'Video & audio call is off'
                  )}
                </span>
                <button
                  onClick={() => {
                    setCallActive(true);
                    setCallMode('docked');
                  }}
                  className="text-xs bg-[#E50914] hover:bg-[#b20710] text-white font-semibold px-3 py-1 rounded-full flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  {callActive ? <Video size={12} /> : <Phone size={12} />}
                  {callActive ? 'Show Here' : 'Join Call'}
                </button>
              </div>
            )}

            {/* Sidebar Tabs */}
            <div className="flex shrink-0 border-b border-white/5">
              <button
                onClick={() => {
                  setActiveTab('chat');
                  setSeenMsgCount(messages.length);
                }}
                className={`relative flex-1 py-2.5 text-sm font-semibold transition-colors ${
                  activeTab === 'chat'
                    ? 'text-white border-b-2 border-[#E50914]'
                    : 'text-white/50 hover:text-white/80'
                }`}
              >
                Chat
                {unreadCount > 0 && activeTab !== 'chat' && (
                  <span className="ml-1.5 inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-[#E50914] text-[9px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('people')}
                className={`flex-1 py-2.5 text-sm font-semibold transition-colors ${
                  activeTab === 'people'
                    ? 'text-white border-b-2 border-[#E50914]'
                    : 'text-white/50 hover:text-white/80'
                }`}
              >
                People ({participantCount})
              </button>
            </div>

            {/* Sidebar Content */}
            <div className="flex-1 min-h-0 overflow-hidden relative">
              {activeTab === 'chat' ? (
                <RoomChat messages={messages} onSendMessage={sendChatMessage} />
              ) : (
                <ParticipantList
                  participants={participants}
                  myPeerId={myPeerId}
                  localUser={localUser}
                />
              )}
            </div>
          </aside>
        )}
      </div>

      <MovieSelectorModal
        isOpen={isMovieSelectorOpen}
        onClose={() => setIsMovieSelectorOpen(false)}
        onSelect={(m) => {
          setServerIndex(0);
          changeMovie(m);
        }}
      />
    </div>
  );
}
