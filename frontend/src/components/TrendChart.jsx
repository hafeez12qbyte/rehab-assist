import { useId } from 'react'
import { accuracyOf } from '../lib/exercises'

// Accuracy-per-session trend as a dependency-free SVG line chart.
// Sessions arrive newest-first; the chart draws them oldest → newest.
export default function TrendChart({ sessions }) {
  const gradientId = useId()
  const points = [...sessions].reverse().map((s) => accuracyOf(s))
  if (points.length < 2) return null

  const W = 640
  const H = 190
  const PAD = { top: 14, right: 14, bottom: 24, left: 34 }
  const x = (i) => PAD.left + (i * (W - PAD.left - PAD.right)) / (points.length - 1)
  const y = (v) => PAD.top + (1 - v / 100) * (H - PAD.top - PAD.bottom)
  const path = points.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const area = `${path} L${x(points.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img"
      aria-label={`Accuracy trend across ${points.length} sessions, latest ${points[points.length - 1]} percent`}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0f766e" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#0f766e" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 50, 100].map((v) => (
        <g key={v}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="#e2e8f0" strokeWidth="1" />
          <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#94a3b8">{v}%</text>
        </g>
      ))}
      <path d={area} fill={`url(#${gradientId})`} />
      <path d={path} fill="none" stroke="#0f766e" strokeWidth="2.5" strokeLinejoin="round" />
      {points.map((v, i) => (
        <circle key={i} cx={x(i)} cy={y(v)} r="4" fill="#fff" stroke="#0f766e" strokeWidth="2">
          <title>{`Session ${i + 1}: ${v}% accuracy`}</title>
        </circle>
      ))}
      <text x={PAD.left} y={H - 6} fontSize="11" fill="#94a3b8">Oldest session</text>
      <text x={W - PAD.right} y={H - 6} fontSize="11" fill="#94a3b8" textAnchor="end">Most recent</text>
    </svg>
  )
}
