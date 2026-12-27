import { useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Maximize2,
  Minimize2,
  PhoneOff,
  PictureInPicture2,
  PanelRight,
  GripVertical,
} from 'lucide-react';

function VideoBox({ stream, isLocal, name, isEnabled, muted, compact = false }) {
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
          <div
            className={`${
              compact ? 'w-9 h-9 text-sm' : 'w-12 h-12 text-base'
            } rounded-full bg-zinc-800 border border-white/10 flex items-center justify-center text-white/60 font-bold`}
          >
            {name?.[0]?.toUpperCase() || '?'}
          </div>
        </div>
      )}

      {/* Name tag */}
      {!compact && (
        <div className="absolute bottom-2 left-2 bg-black/65 backdrop-blur-sm px-2 py-0.5 rounded text-[10px] font-medium text-white flex items-center gap-1.5 max-w-[72%] truncate">
          <span className="truncate">
            {name} {isLocal && '(You)'}
          </span>
          {!isEnabled && <VideoOff size={10} className="text-red-400 shrink-0" />}
        </div>
      )}
    </div>
  );
}

export default function VideoCall({
  myPeerId,
  localUser,
  participants,
  localStream,
  remoteStreams,
  micEnabled,
  cameraEnabled,
  toggleMic,
  toggleCamera,
  mediaError,
  callSize = 'normal',
  isPip = false,
  onCycleSize,
  onTogglePip,
  onMinimize,
  onCloseCall,
  onDragPointerDown,
}) {
  // Always filter and look up remote streams by peerId (never colliding user.id)
  const otherParticipants = Object.values(participants).filter((p) =>
    p.peerId ? p.peerId !== myPeerId : p.id !== localUser.id
  );

  const totalBoxes = 1 + otherParticipants.length;
  let gridClass = 'grid-cols-1';
  if (totalBoxes === 2) gridClass = 'grid-cols-2';
  else if (totalBoxes >= 3) gridClass = 'grid-cols-2 grid-rows-2';

  const sizeLabel =
    callSize === 'compact' ? 'Small' : callSize === 'large' ? 'Large' : 'Normal';

  return (
    <div className="absolute inset-0 flex flex-col select-none">
      {/* Top Action Bar: Drag handle (PiP) + Resize + Float/Dock + Minimize + End Call */}
      <div
        className={`absolute top-2 left-2 right-2 z-20 flex items-center justify-between gap-1 ${
          isPip ? 'cursor-move touch-none' : 'pointer-events-none'
        }`}
        onPointerDown={isPip ? onDragPointerDown : undefined}
      >
        {/* Left: PiP drag grip or media error badge */}
        <div className="flex items-center gap-1.5 min-w-0 pointer-events-auto">
          {isPip && (
            <span
              className="h-7 w-6 rounded-full bg-black/65 border border-white/15 text-white/75 flex items-center justify-center backdrop-blur"
              title="Drag to move"
            >
              <GripVertical size={12} />
            </span>
          )}
          {mediaError && !isPip && (
            <div className="bg-black/75 border border-red-500/40 backdrop-blur text-white text-[10px] px-2.5 py-1 rounded-full max-w-[180px] sm:max-w-[240px] truncate">
              {mediaError}
            </div>
          )}
        </div>

        {/* Right: Resize + Float/Dock + Minimize to icon + End Call */}
        <div
          className="flex items-center gap-1.5 pointer-events-auto"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {onCycleSize && (
            <button
              onClick={onCycleSize}
              title={`Resize call (${sizeLabel})`}
              className="h-8 px-2.5 rounded-full bg-black/70 hover:bg-black/90 border border-white/15 text-white/90 hover:text-white flex items-center gap-1 text-[10px] font-semibold backdrop-blur transition-colors active:scale-95"
            >
              {callSize === 'large' ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
              <span className="hidden sm:inline">{sizeLabel}</span>
            </button>
          )}

          {onTogglePip && (
            <button
              onClick={onTogglePip}
              title={isPip ? 'Dock back to sidebar' : 'Float video over movie'}
              className="w-8 h-8 rounded-full bg-black/70 hover:bg-black/90 border border-white/15 text-white/90 hover:text-white flex items-center justify-center backdrop-blur transition-colors active:scale-95"
            >
              {isPip ? <PanelRight size={13} /> : <PictureInPicture2 size={13} />}
            </button>
          )}

          {onMinimize && (
            <button
              onClick={onMinimize}
              title="Hide video to icon (keep talking)"
              className="w-8 h-8 rounded-full bg-black/70 hover:bg-black/90 border border-white/15 text-white/90 hover:text-white flex items-center justify-center backdrop-blur transition-colors active:scale-95"
            >
              <Minimize2 size={13} />
            </button>
          )}

          {onCloseCall && (
            <button
              onClick={onCloseCall}
              title="End call (turn off mic & camera)"
              className="w-8 h-8 rounded-full bg-[#E50914]/90 hover:bg-[#E50914] text-white flex items-center justify-center shadow-lg transition-colors active:scale-95"
            >
              <PhoneOff size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Video Grid */}
      <div className={`flex-1 grid ${gridClass} gap-0.5 bg-black`}>
        <VideoBox
          stream={localStream}
          isLocal={true}
          name={localUser.name}
          isEnabled={cameraEnabled}
          compact={isPip && callSize === 'compact'}
        />

        {otherParticipants.map((p) => {
          const streamKey = p.peerId || p.id;
          const remoteStream = remoteStreams[streamKey];
          const hasVideoTrack = Boolean(remoteStream?.getVideoTracks?.().length);
          return (
            <VideoBox
              key={streamKey}
              stream={remoteStream}
              isLocal={false}
              name={p.name}
              isEnabled={Boolean(remoteStream && hasVideoTrack)}
              compact={isPip && callSize === 'compact'}
            />
          );
        })}
      </div>

      {/* Bottom Touch-Friendly Call Controls */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5">
        <button
          onClick={toggleMic}
          title={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
          className={`${
            isPip ? 'w-8 h-8' : 'w-10 h-10'
          } rounded-full flex items-center justify-center transition-all shadow-lg active:scale-95 ${
            micEnabled
              ? 'bg-black/65 hover:bg-white/25 border border-white/20 text-white backdrop-blur'
              : 'bg-[#E50914] text-white'
          }`}
        >
          {micEnabled ? <Mic size={isPip ? 14 : 17} /> : <MicOff size={isPip ? 14 : 17} />}
        </button>
        <button
          onClick={toggleCamera}
          title={cameraEnabled ? 'Turn off camera' : 'Turn on camera'}
          className={`${
            isPip ? 'w-8 h-8' : 'w-10 h-10'
          } rounded-full flex items-center justify-center transition-all shadow-lg active:scale-95 ${
            cameraEnabled
              ? 'bg-black/65 hover:bg-white/25 border border-white/20 text-white backdrop-blur'
              : 'bg-[#E50914] text-white'
          }`}
        >
          {cameraEnabled ? <Video size={isPip ? 14 : 17} /> : <VideoOff size={isPip ? 14 : 17} />}
        </button>
      </div>
    </div>
  );
}
