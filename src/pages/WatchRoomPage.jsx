import { useState } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Users, Settings } from 'lucide-react';
import { useRoom } from '../hooks/useRoom';
import { useWebRTC } from '../hooks/useWebRTC';
import VideoCall from '../components/WatchRoom/VideoCall';
import RoomChat from '../components/WatchRoom/RoomChat';
import ParticipantList from '../components/WatchRoom/ParticipantList';
import MovieSelectorModal from '../components/WatchRoom/MovieSelectorModal';

export default function WatchRoomPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const initialMovie = location.state?.initialMovie || null;

  const {
    peer,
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

  const {
    localStream,
    remoteStreams,
    micEnabled,
    cameraEnabled,
    toggleMic,
    toggleCamera,
    mediaError
  } = useWebRTC(peer, localUser, participants);

  const [activeTab, setActiveTab] = useState('chat'); // 'chat' or 'people'
  const [isMovieSelectorOpen, setIsMovieSelectorOpen] = useState(false);

  // Connection state handling
  if (connectionState === 'connecting') {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex flex-col items-center justify-center">
        <div className="w-12 h-12 rounded-full border-4 border-[#E50914]/20 border-t-[#E50914] animate-spin mb-4" />
        <p className="text-white/70">Connecting to room...</p>
      </div>
    );
  }

  if (connectionState === 'error') {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex flex-col items-center justify-center">
        <div className="text-[#E50914] text-xl mb-4">⚠️ {roomError}</div>
        <button onClick={() => navigate('/')} className="btn-red px-6 py-2 rounded-lg">Go Home</button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black flex flex-col h-screen overflow-hidden text-white font-sans">
      {/* Top Navigation */}
      <header className="h-16 shrink-0 bg-zinc-950/80 border-b border-white/10 flex items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/')} className="text-white/70 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </button>
          <div className="flex items-center gap-2">
            <span className="font-bold text-lg tracking-wide text-[#E50914]">STREAMIX</span>
            <span className="text-white/30">|</span>
            <span className="text-sm font-semibold bg-white/10 px-2.5 py-1 rounded-md">Room: {id}</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 text-sm text-white/70">
            <Users size={16} />
            <span className="font-semibold">{Object.keys(participants).length}</span>
          </div>
          {isHost && (
            <button
              onClick={() => setIsMovieSelectorOpen(true)}
              className="text-xs bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-full transition-colors flex items-center gap-1.5"
            >
              <Settings size={14} /> Host Controls
            </button>
          )}
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        
        {/* Left Side: Movie Player (Iframe) */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#0a0a0a] relative">
          {movie ? (
            <iframe
              key={movie.id}
              src={`https://vidlink.pro/movie/${movie.id}`}
              title="Movie Player"
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
              className="w-full h-full border-0"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <p className="text-white/50 mb-4">No movie selected.</p>
              {isHost ? (
                <button onClick={() => setIsMovieSelectorOpen(true)} className="btn-red px-6 py-2 rounded-lg">
                  Select a Movie
                </button>
              ) : (
                <p className="text-sm text-white/30">Waiting for host to select a movie...</p>
              )}
            </div>
          )}
        </div>

        {/* Right Side: Sidebar */}
        <div className="w-full lg:w-96 flex flex-col shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 bg-zinc-950/80 max-h-[40vh] lg:max-h-full">
          
          {/* Video Call Grid */}
          <div className="h-[180px] sm:h-[220px] lg:h-auto lg:aspect-video shrink-0 border-b border-white/10 bg-black overflow-hidden relative">
            <VideoCall 
              localUser={localUser}
              participants={participants}
              localStream={localStream}
              remoteStreams={remoteStreams}
              micEnabled={micEnabled}
              cameraEnabled={cameraEnabled}
              toggleMic={toggleMic}
              toggleCamera={toggleCamera}
              mediaError={mediaError}
            />
          </div>

          {/* Sidebar Tabs */}
          <div className="flex shrink-0 border-b border-white/5">
            <button 
              onClick={() => setActiveTab('chat')}
              className={`flex-1 py-3 text-sm font-semibold transition-colors ${activeTab === 'chat' ? 'text-white border-b-2 border-[#E50914]' : 'text-white/50 hover:text-white/80'}`}
            >
              Chat
            </button>
            <button 
              onClick={() => setActiveTab('people')}
              className={`flex-1 py-3 text-sm font-semibold transition-colors ${activeTab === 'people' ? 'text-white border-b-2 border-[#E50914]' : 'text-white/50 hover:text-white/80'}`}
            >
              People
            </button>
          </div>

          {/* Sidebar Content */}
          <div className="flex-1 min-h-0 overflow-hidden relative">
            {activeTab === 'chat' ? (
              <RoomChat messages={messages} onSendMessage={sendChatMessage} />
            ) : (
              <ParticipantList participants={participants} localUser={localUser} />
            )}
          </div>
        </div>

      </div>

      <MovieSelectorModal 
        isOpen={isMovieSelectorOpen}
        onClose={() => setIsMovieSelectorOpen(false)}
        onSelect={changeMovie}
      />
    </div>
  );
}
