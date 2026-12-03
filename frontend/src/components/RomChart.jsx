import { useId } from 'react'

// Range-of-motion-per-session chart as a dependency-free SVG line chart.
// Points arrive oldest → newest: { rom, min, max, startedAt } in degrees.
export default function RomChart({ points, exerciseName }) {
  const gradientId = useId()
  if (points.length < 2) return null

  const values = points.map((p) => p.rom)
  const maxRom = Math.max(30, ...values)
  const W = 640
  const H = 190
  const PAD = { top: 14, right: 14, bottom: 24, left: 34 }
  const x = (i) => PAD.left + (i * (W - PAD.left - PAD.right)) / (points.length - 1)
  const y = (v) => PAD.top + (1 - v / maxRom) * (H - PAD.top - PAD.bottom)
  const path = values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const area = `${path} L${x(points.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`
  const ticks = [0, Math.round(maxRom / 2), maxRom]

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img"
      aria-label={`Range of motion for ${exerciseName} across ${points.length} sessions, latest ${values[values.length - 1]} degrees`}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0f766e" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#0f766e" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="#e2e8f0" strokeWidth="1" />
          <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#94a3b8">{v}°</text>
        </g>
      ))}
      <path d={area} fill={`url(#${gradientId})`} />
      <path d={path} fill="none" stroke="#0f766e" strokeWidth="2.5" strokeLinejoin="round" />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.rom)} r="4" fill="#fff" stroke="#0f766e" strokeWidth="2">
          <title>{`Session ${i + 1}: range of motion ${p.rom}° (${p.min}° to ${p.max}°)`}</title>
        </circle>
      ))}
      <text x={PAD.left} y={H - 6} fontSize="11" fill="#94a3b8">Oldest session</text>
      <text x={W - PAD.right} y={H - 6} fontSize="11" fill="#94a3b8" textAnchor="end">Most recent</text>
    </svg>
  )
}
