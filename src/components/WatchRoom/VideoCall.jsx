import { useEffect, useRef } from 'react';
import { Mic, MicOff, Video, VideoOff } from 'lucide-react';

function VideoBox({ stream, isLocal, name, isEnabled, muted }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="relative w-full h-full bg-zinc-900 overflow-hidden">
      {stream && isEnabled ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal || muted}
          className={`w-full h-full object-cover ${isLocal ? 'scale-x-[-1]' : ''}`}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-900">
          <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center text-white/50 font-bold text-lg">
            {name?.[0]?.toUpperCase() || '?'}
          </div>
        </div>
      )}
      
      {/* Name tag */}
      <div className="absolute bottom-2 left-2 bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded text-[10px] font-medium text-white flex items-center gap-1.5">
        {name} {isLocal && '(You)'}
        {!isEnabled && <VideoOff size={10} className="text-red-500" />}
      </div>
    </div>
  );
}

export default function VideoCall({
  localUser,
  participants,
  localStream,
  remoteStreams,
  micEnabled,
  cameraEnabled,
  toggleMic,
  toggleCamera,
  mediaError
}) {
  const otherParticipants = Object.values(participants).filter(p => p.id !== localUser.id);
  
  const totalBoxes = 1 + otherParticipants.length;
  let gridClass = "grid-cols-1";
  if (totalBoxes === 2) gridClass = "grid-cols-2";
  else if (totalBoxes >= 3) gridClass = "grid-cols-2 grid-rows-2";

  return (
    <div className="absolute inset-0 flex flex-col">
      {/* Video Grid */}
      <div className={`flex-1 grid ${gridClass} gap-0.5 bg-black`}>
        {/* Local Video */}
        <VideoBox 
          stream={localStream} 
          isLocal={true} 
          name={localUser.name} 
          isEnabled={cameraEnabled} 
        />
        
        {/* Remote Videos */}
        {otherParticipants.map(p => (
          <VideoBox 
            key={p.id}
            stream={remoteStreams[p.id]} 
            isLocal={false} 
            name={p.name} 
            isEnabled={!!remoteStreams[p.id]}
          />
        ))}
      </div>

      {/* Controls Overlay */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-2">
        <button 
          onClick={toggleMic}
          className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors shadow-lg ${micEnabled ? 'bg-white/20 hover:bg-white/30 text-white backdrop-blur' : 'bg-[#E50914] text-white'}`}
        >
          {micEnabled ? <Mic size={16} /> : <MicOff size={16} />}
        </button>
        <button 
          onClick={toggleCamera}
          className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors shadow-lg ${cameraEnabled ? 'bg-white/20 hover:bg-white/30 text-white backdrop-blur' : 'bg-[#E50914] text-white'}`}
        >
          {cameraEnabled ? <Video size={16} /> : <VideoOff size={16} />}
        </button>
      </div>

      {mediaError && (
        <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-red-500/80 backdrop-blur text-white text-[10px] px-2 py-1 rounded">
          {mediaError}
        </div>
      )}
    </div>
  );
}
