// Lime rounded square with a navy pulse line. Used in the nav,
// the sidebar and the auth screens.
export default function LogoMark({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" style={{ flex: 'none', display: 'block' }}>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#fbbf24" />
      <polyline
        points="10,34 23,34 28,21 36,47 41,34 54,34"
        fill="none" stroke="#1e1b4b" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"
      />
    </svg>
  )
}
