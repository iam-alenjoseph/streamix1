import { Star } from 'lucide-react';

export default function ParticipantList({ participants, myPeerId, localUser }) {
  const isLocalParticipant = (p) =>
    myPeerId ? p.peerId === myPeerId : p.id === localUser?.id;

  const participantList = Object.values(participants).sort((a, b) => {
    if (a.isHost) return -1;
    if (b.isHost) return 1;
    if (isLocalParticipant(a)) return -1;
    if (isLocalParticipant(b)) return 1;
    return (a.joinedAt || 0) - (b.joinedAt || 0);
  });

  return (
    <div className="absolute inset-0 overflow-y-auto p-4 space-y-3 bg-zinc-950/80 scrollbar-hide">
      <div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-4 px-2">
        People in Room ({participantList.length})
      </div>

      {participantList.map((p) => {
        const isMe = isLocalParticipant(p);
        const key = p.peerId || p.id;

        return (
          <div
            key={key}
            className="flex items-center gap-3 bg-white/5 p-3 rounded-xl border border-white/5"
          >
            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-[#E50914]/80 flex items-center justify-center text-white font-bold">
                {p.avatar || p.name?.[0]?.toUpperCase() || '?'}
              </div>
              <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 border-2 border-black rounded-full" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-white truncate">{p.name}</p>
                {isMe && (
                  <span className="text-[10px] text-white/40 bg-white/10 px-1.5 py-0.5 rounded">
                    You
                  </span>
                )}
              </div>
              <p className="text-xs text-white/50 mt-0.5 flex items-center gap-1">
                {p.isHost ? (
                  <>
                    <Star size={10} className="text-[#f5c518]" fill="#f5c518" />
                    Host
                  </>
                ) : (
                  'Watching'
                )}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
