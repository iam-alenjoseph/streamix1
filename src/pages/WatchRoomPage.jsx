import { useState, useRef, useCallback } from 'react';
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
} from 'lucide-react';
import { useRoom } from '../hooks/useRoom';
import { useWebRTC } from '../hooks/useWebRTC';
import { FALLBACK_SERVERS, TV_FALLBACK_SERVERS } from '../services/api';
import VideoCall from '../components/WatchRoom/VideoCall';
import RoomChat from '../components/WatchRoom/RoomChat';
import ParticipantList from '../components/WatchRoom/ParticipantList';
import MovieSelectorModal from '../components/WatchRoom/MovieSelectorModal';
import LoadingScreen from '../components/LoadingScreen';

const SIZE_HEIGHTS = {
  compact: 130,
  normal: 220,
  large: 360,
};

const SIZE_ORDER = ['compact', 'normal', 'large'];

export default function WatchRoomPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const initialMovie = location.state?.initialMovie || null;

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

  const [callActive, setCallActive] = useState(true);
  const [callSize, setCallSize] = useState('normal');
  const [customCallHeight, setCustomCallHeight] = useState(null);
  const [copied, setCopied] = useState(false);
  const [serverIndex, setServerIndex] = useState(0);
  const [activeTab, setActiveTab] = useState('chat');
  const [isMovieSelectorOpen, setIsMovieSelectorOpen] = useState(false);
  const dragStartRef = useRef(null);

  const {
    localStream,
    remoteStreams,
    micEnabled,
    cameraEnabled,
    toggleMic,
    toggleCamera,
    mediaError,
  } = useWebRTC(peer, participants, { callActive });

  const handleCycleSize = useCallback(() => {
    setCustomCallHeight(null);
    setCallSize((prev) => {
      const nextIdx = (SIZE_ORDER.indexOf(prev) + 1) % SIZE_ORDER.length;
      return SIZE_ORDER[nextIdx];
    });
  }, []);

  const handleResizePointerDown = useCallback(
    (e) => {
      e.preventDefault();
      const startHeight = customCallHeight ?? SIZE_HEIGHTS[callSize];
      dragStartRef.current = { startY: e.clientY, startHeight };

      const onMove = (moveEvent) => {
        if (!dragStartRef.current) return;
        const delta = moveEvent.clientY - dragStartRef.current.startY;
        const next = Math.min(480, Math.max(100, dragStartRef.current.startHeight + delta));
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
          <button onClick={() => navigate('/watch-together')} className="btn-info px-5 py-2 rounded-lg text-sm">
            Try Another Code
          </button>
          <button onClick={() => navigate('/')} className="btn-red px-5 py-2 rounded-lg text-sm">
            Go Home
          </button>
        </div>
      </div>
    );
  }

  const isTv = movie?.media_type === 'tv' || Boolean(movie?.first_air_date && !movie?.release_date);
  const servers = isTv ? TV_FALLBACK_SERVERS : FALLBACK_SERVERS;
  const activeServer = servers[serverIndex % servers.length];
  const embedUrl = movie
    ? isTv
      ? activeServer.url(movie.id, 1, 1)
      : activeServer.url(movie.id, movie?.external_ids?.imdb_id)
    : null;

  const callHeight = customCallHeight ?? SIZE_HEIGHTS[callSize];

  return (
    <div className="min-h-screen bg-black flex flex-col h-screen overflow-hidden text-white font-sans">
      {/* Top Navigation */}
      <header className="h-14 sm:h-16 shrink-0 bg-zinc-950/90 border-b border-white/10 flex items-center justify-between px-3 sm:px-6 gap-2">
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          <button
            onClick={() => navigate('/')}
            className="text-white/70 hover:text-white transition-colors shrink-0"
            title="Leave room"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold text-base sm:text-lg tracking-wide text-[#E50914] hidden sm:inline">
              STREAMIX
            </span>
            <span className="text-white/30 hidden sm:inline">|</span>
            <span className="text-xs sm:text-sm font-semibold bg-white/10 px-2.5 py-1 rounded-md truncate">
              Room: {(id || '').toUpperCase()}
            </span>
            <button
              onClick={handleCopyInvite}
              title="Copy invite link"
              className="text-xs bg-white/10 hover:bg-white/20 px-2 py-1 rounded-md flex items-center gap-1 transition-colors shrink-0"
            >
              {copied ? <Check size={13} className="text-green-400" /> : <Copy size={13} />}
              <span className="hidden md:inline">{copied ? 'Copied' : 'Invite'}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {movie && (
            <button
              onClick={() => setServerIndex((i) => (i + 1) % servers.length)}
              title={`Switch server (Current: ${activeServer.name})`}
              className="text-xs bg-white/10 hover:bg-white/20 px-2.5 py-1.5 rounded-full transition-colors flex items-center gap-1.5"
            >
              <Server size={13} className="text-[#E50914]" />
              <span className="hidden md:inline">{activeServer.name}</span>
            </button>
          )}

          {!callActive && (
            <button
              onClick={() => setCallActive(true)}
              className="text-xs bg-[#E50914] hover:bg-[#b20710] px-2.5 sm:px-3 py-1.5 rounded-full transition-colors flex items-center gap-1.5 font-semibold"
              title="Rejoin video & audio call"
            >
              <Phone size={13} />
              <span className="hidden sm:inline">Join Call</span>
            </button>
          )}

          <div className="flex items-center gap-1 text-xs sm:text-sm text-white/70">
            <Users size={15} />
            <span className="font-semibold">{Object.keys(participants).length}</span>
          </div>

          {isHost && (
            <button
              onClick={() => setIsMovieSelectorOpen(true)}
              className="text-xs bg-white/10 hover:bg-white/20 px-2.5 sm:px-3 py-1.5 rounded-full transition-colors flex items-center gap-1.5"
            >
              <Settings size={14} />
              <span className="hidden sm:inline">Host</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Left Side: Movie / Series Player */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#0a0a0a] relative">
          {embedUrl ? (
            <iframe
              key={`${movie.id}-${serverIndex}`}
              src={embedUrl}
              title={movie.title || movie.name || 'Watch Together Player'}
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
              className="w-full h-full border-0"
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
        </div>

        {/* Right Side: Resizable Video Call + Chat / People Sidebar */}
        <div className="w-full lg:w-96 flex flex-col shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 bg-zinc-950/90 max-h-[48vh] lg:max-h-full">
          {callActive && (
            <>
              <div
                style={{ height: callHeight }}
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
                  onCycleSize={handleCycleSize}
                  onCloseCall={() => setCallActive(false)}
                />
              </div>

              {/* Drag-to-resize handle */}
              <div
                onPointerDown={handleResizePointerDown}
                title="Drag to resize call panel"
                className="h-3 shrink-0 bg-zinc-900 hover:bg-[#E50914]/40 border-y border-white/10 cursor-row-resize flex items-center justify-center transition-colors select-none"
              >
                <GripHorizontal size={14} className="text-white/35" />
              </div>
            </>
          )}

          {/* Sidebar Tabs */}
          <div className="flex shrink-0 border-b border-white/5">
            <button
              onClick={() => setActiveTab('chat')}
              className={`flex-1 py-3 text-sm font-semibold transition-colors ${
                activeTab === 'chat'
                  ? 'text-white border-b-2 border-[#E50914]'
                  : 'text-white/50 hover:text-white/80'
              }`}
            >
              Chat
            </button>
            <button
              onClick={() => setActiveTab('people')}
              className={`flex-1 py-3 text-sm font-semibold transition-colors ${
                activeTab === 'people'
                  ? 'text-white border-b-2 border-[#E50914]'
                  : 'text-white/50 hover:text-white/80'
              }`}
            >
              People ({Object.keys(participants).length})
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
        </div>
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
