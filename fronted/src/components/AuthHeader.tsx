/**
 * Shared header row for auth pages: BookMySeat brand mark + optional Go back button.
 */
export function AuthHeader({ onBack }: { onBack?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2.5 mb-8">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center glass-btn-gold">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M2 3h2v2H2V3zm3 0h2v2H5V3zm3 0h2v2H8V3zm3 0h2v2h-2V3zM2 11h2v2H2v-2zm9 0h2v2h-2v-2zM1 5h14v6H1V5z" fill="#07070f" />
          </svg>
        </div>
        <span className="font-display text-lg font-bold" style={{ color: '#f0f0f8' }}>
          BookMy<span className="text-gold-gradient">Seat</span>
        </span>
      </div>
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all hover:opacity-80 glass-panel cursor-pointer"
          style={{ color: '#9999bb' }}
        >
          ← Go back
        </button>
      )}
    </div>
  )
}
