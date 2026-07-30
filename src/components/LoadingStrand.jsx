export default function LoadingStrand() {
  return (
    <div className="loading-overlay">
      <div className="strand-container">
        <svg viewBox="0 0 120 60" overflow="visible">
          {/* Web strand 1 */}
          <path
            className="strand-path"
            d="M0,30 Q30,5 60,30 Q90,55 120,30"
          />
          {/* Web strand 2 */}
          <path
            className="strand-path-2"
            d="M0,20 Q30,45 60,20 Q90,0 120,20"
          />
          {/* Anchor dots */}
          <circle cx="0" cy="30" r="3" fill="#e63946" opacity="0.6" />
          <circle cx="120" cy="30" r="3" fill="#e63946" opacity="0.6" />
        </svg>
      </div>
      <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Loading…</span>
    </div>
  )
}
