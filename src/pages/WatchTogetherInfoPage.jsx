import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Video, MessageSquare, PlayCircle, Plus, LogIn } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export default function WatchTogetherInfoPage() {
  const navigate = useNavigate();
  const [joinCode, setJoinCode] = useState('');

  const handleJoin = (e) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned) {
      navigate(`/room/${cleaned}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex flex-col page-enter">
      <Navbar />

      <div className="flex-1 max-w-6xl mx-auto px-4 md:px-10 pt-32 pb-20 w-full">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          
          {/* Left: Info */}
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E50914]/10 text-[#E50914] text-sm font-semibold mb-6">
              <Users size={16} />
              New Feature
            </div>
            
            <h1 className="text-4xl md:text-6xl font-black text-white mb-6 leading-tight">
              Movies are <br/> <span className="text-[#E50914]">better together.</span>
            </h1>
            
            <p className="text-white/70 text-lg md:text-xl mb-10 max-w-lg leading-relaxed">
              Create a private room, invite a friend, and chat face-to-face while watching the exact same movie on your screens.
            </p>

            <div className="space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center shrink-0">
                  <PlayCircle size={20} className="text-[#E50914]" />
                </div>
                <div>
                  <h3 className="text-white font-bold text-lg mb-1">Shared Screen Experience</h3>
                  <p className="text-white/50 text-sm">Everyone in the room watches the same movie side-by-side with chat.</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center shrink-0">
                  <Video size={20} className="text-[#E50914]" />
                </div>
                <div>
                  <h3 className="text-white font-bold text-lg mb-1">Video & Audio Call</h3>
                  <p className="text-white/50 text-sm">See their reactions and chat in real-time with built-in WebRTC video calling.</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center shrink-0">
                  <MessageSquare size={20} className="text-[#E50914]" />
                </div>
                <div>
                  <h3 className="text-white font-bold text-lg mb-1">Live Chat</h3>
                  <p className="text-white/50 text-sm">Share links, emojis, and thoughts in the dedicated room chat.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Actions */}
          <div className="bg-zinc-900/50 border border-white/10 p-8 rounded-2xl glass">
            <h2 className="text-2xl font-bold text-white mb-8">Get Started</h2>

            <div className="space-y-8">
              {/* Join Room */}
              <div>
                <label className="block text-sm font-semibold text-white/70 mb-3">
                  Join an existing room
                </label>
                <form onSubmit={handleJoin} className="flex gap-3">
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    placeholder="Enter Room Code"
                    className="flex-1 bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#E50914] transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={!joinCode.trim()}
                    className="btn-red px-6 py-3 rounded-xl font-semibold flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <LogIn size={18} /> Join
                  </button>
                </form>
              </div>

              <div className="relative flex items-center py-4">
                <div className="flex-grow border-t border-white/10"></div>
                <span className="flex-shrink-0 mx-4 text-white/30 text-sm font-bold">OR</span>
                <div className="flex-grow border-t border-white/10"></div>
              </div>

              {/* Create Room */}
              <div>
                <label className="block text-sm font-semibold text-white/70 mb-3">
                  Start a new watch party
                </label>
                <button 
                  onClick={() => navigate('/')} 
                  className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-white py-4 rounded-xl font-semibold transition-colors flex items-center justify-center gap-2"
                >
                  <Plus size={20} />
                  Browse Movies to Create Room
                </button>
                <p className="text-center text-white/30 text-xs mt-3">
                  Find a movie you like and click the "Watch Together" button to start a room.
                </p>
              </div>
            </div>

          </div>

        </div>
      </div>
      
      <Footer />
    </div>
  );
}
