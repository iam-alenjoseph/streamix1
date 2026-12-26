import { useState, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';

export default function RoomChat({ messages, onSendMessage }) {
  const [inputText, setInputText] = useState('');
  const bottomRef = useRef(null);

  // Auto-scroll to bottom on new message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (inputText.trim()) {
      onSendMessage(inputText);
      setInputText('');
    }
  };

  const formatTime = (ts) => {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="absolute inset-0 flex flex-col bg-zinc-950/80">
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center opacity-50">
            <p className="text-sm">No messages yet.</p>
            <p className="text-xs mt-1">Start the conversation!</p>
          </div>
        )}
        
        {messages.map((msg, idx) => {
          if (msg.type === 'system') {
            return (
              <div key={msg.id} className="text-center">
                <span className="bg-white/10 text-white/50 text-[10px] uppercase tracking-wider px-2 py-1 rounded-full">
                  {msg.text}
                </span>
              </div>
            );
          }

          // User message
          const showAvatar = idx === 0 || messages[idx - 1].userId !== msg.userId || messages[idx - 1].type === 'system';
          
          return (
            <div key={msg.id} className={`flex gap-3 ${showAvatar ? 'mt-4' : 'mt-1'}`}>
              {showAvatar ? (
                <div className="w-8 h-8 rounded-full bg-[#E50914]/80 flex items-center justify-center text-white text-xs font-bold shrink-0">
                  {msg.userAvatar}
                </div>
              ) : (
                <div className="w-8 shrink-0" />
              )}
              
              <div className="flex-1 min-w-0">
                {showAvatar && (
                  <div className="flex items-baseline gap-2 mb-0.5">
                    <span className="text-sm font-semibold text-white/90">{msg.userName}</span>
                    <span className="text-[10px] text-white/40">{formatTime(msg.timestamp)}</span>
                  </div>
                )}
                <p className="text-sm text-white/80 leading-relaxed break-words bg-white/5 inline-block px-3 py-1.5 rounded-2xl rounded-tl-sm">
                  {msg.text}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input Area */}
      <div className="shrink-0 p-4 border-t border-white/10 bg-black/50">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 bg-white/5 border border-white/10 rounded-full px-4 py-2 text-sm text-white focus:outline-none focus:border-[#E50914] transition-colors"
          />
          <button 
            type="submit"
            disabled={!inputText.trim()}
            className="w-10 h-10 rounded-full bg-[#E50914] text-white flex items-center justify-center shrink-0 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Send size={16} className="-ml-0.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
