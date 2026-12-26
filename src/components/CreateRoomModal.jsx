import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Users, Copy, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function CreateRoomModal({ isOpen, onClose, movie }) {
  const navigate = useNavigate();
  const [roomName, setRoomName] = useState(`${movie?.title} Watch Party`);
  const [isPrivate, setIsPrivate] = useState(true);
  const [createdRoomId, setCreatedRoomId] = useState(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCreate = () => {
    // Generate a unique 6-character room code
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    
    // We could store the room name/privacy in Supabase DB, 
    // but we are using a serverless approach where the host holds the state.
    // For now, we'll just redirect to the room with the movie ID in local storage or query params,
    // or just let the host set the movie when they join.
    // Better: pass the movie ID via state
    setCreatedRoomId(code);
  };

  const handleCopy = () => {
    const link = `${window.location.origin}${window.location.pathname}#/room/${createdRoomId}`;
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleJoin = () => {
    navigate(`/room/${createdRoomId}`, { state: { initialMovie: movie } });
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        />
        
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-lg glass border border-white/10 rounded-2xl shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Users className="text-[#E50914]" size={20} />
              Watch Together
            </h2>
            <button onClick={onClose} className="text-white/50 hover:text-white p-1 rounded-full hover:bg-white/10 transition">
              <X size={20} />
            </button>
          </div>

          {/* Content */}
          <div className="p-6">
            {!createdRoomId ? (
              <>
                <div className="flex gap-4 mb-6">
                  <img
                    src={movie?.custom_poster || `https://image.tmdb.org/t/p/w154${movie?.poster_path}`}
                    alt={movie?.title || movie?.name}
                    className="w-20 rounded shadow-lg object-cover"
                  />
                  <div>
                    <p className="text-white/50 text-xs font-semibold uppercase tracking-wider mb-1">
                      Selected {movie?.media_type === 'tv' ? 'Series' : 'Movie'}
                    </p>
                    <p className="text-white font-bold text-lg leading-tight">{movie?.title || movie?.name}</p>
                    <p className="text-white/50 text-sm mt-1">{(movie?.release_date || movie?.first_air_date)?.slice(0, 4)}</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-white/70 text-sm font-medium mb-1.5">Room Name</label>
                    <input
                      type="text"
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#E50914] transition-colors"
                    />
                  </div>
                  
                  <div className="flex items-center justify-between bg-white/5 p-4 rounded-xl border border-white/5">
                    <div>
                      <p className="text-white font-medium text-sm">Private Room</p>
                      <p className="text-white/40 text-xs mt-0.5">Only people with the link can join</p>
                    </div>
                    <button
                      onClick={() => setIsPrivate(!isPrivate)}
                      className={`w-11 h-6 rounded-full transition-colors relative ${isPrivate ? 'bg-[#E50914]' : 'bg-white/20'}`}
                    >
                      <div className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${isPrivate ? 'translate-x-5' : 'translate-x-0'}`} />
                    </button>
                  </div>
                </div>

                <button
                  onClick={handleCreate}
                  className="w-full btn-red py-3.5 rounded-xl font-bold mt-8 flex items-center justify-center gap-2"
                >
                  Generate Room
                </button>
              </>
            ) : (
              <div className="text-center py-4">
                <div className="w-16 h-16 bg-[#E50914]/20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Users size={32} className="text-[#E50914]" />
                </div>
                
                <h3 className="text-2xl font-bold text-white mb-2">Room is Ready!</h3>
                <p className="text-white/50 text-sm mb-6">Invite your friends using the code or link below.</p>
                
                <div className="bg-black/50 border border-white/10 rounded-xl p-4 mb-6 relative group">
                  <p className="text-white/40 text-xs font-semibold uppercase tracking-wider mb-1">Room Code</p>
                  <p className="text-4xl font-black text-white tracking-widest">{createdRoomId}</p>
                  
                  <button
                    onClick={handleCopy}
                    className="absolute top-1/2 -translate-y-1/2 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                  >
                    {copied ? <Check size={18} className="text-green-500" /> : <Copy size={18} />}
                  </button>
                </div>
                
                <button
                  onClick={handleJoin}
                  className="w-full btn-red py-3.5 rounded-xl font-bold flex items-center justify-center gap-2"
                >
                  Enter Room Now
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
