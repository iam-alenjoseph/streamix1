export default function LoadingScreen({ message = 'Loading cinema...', fullScreen = false, fading = false }) {
  return (
    <div
      className={`${
        fullScreen ? 'fixed inset-0 z-[999]' : 'min-h-screen w-full'
      } bg-[#0a0a0a] flex flex-col items-center justify-center overflow-hidden ${
        fading ? 'loader-fade-out pointer-events-none' : ''
      }`}
      role="status"
      aria-live="polite"
      aria-label={message}
    >
      {/* Subtle ambient crimson glow */}
      <div className="loader-aura pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center gap-6 px-6">
        {/* Dual-ring cinematic spinner */}
        <div className="relative w-16 h-16 flex items-center justify-center">
          <div className="loader-ring-outer" />
          <div className="loader-ring-inner" />
          <div className="loader-play-triangle" />
        </div>

        {/* Brand wordmark with shimmer */}
        <div className="flex flex-col items-center gap-3">
          <span className="loader-wordmark text-2xl sm:text-3xl font-black tracking-[0.22em] uppercase">
            STREAMIX
          </span>

          {/* Indeterminate crimson progress bar */}
          <div className="w-40 h-[3px] rounded-full bg-white/10 overflow-hidden relative">
            <div className="loader-progress-bar" />
          </div>

          {message && (
            <p className="text-[11px] uppercase tracking-[0.25em] text-white/40 font-medium loader-pulse-text">
              {message}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
