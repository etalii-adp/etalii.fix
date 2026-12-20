// Hand-made SVG "photos" and renders, so the mockup needs no image assets.
import { useId, useState } from 'react'
import { photoUrl } from './photos'

/** A stock photo where one exists for this key, drawn over the SVG illustration that stays as fallback. */
export function Illustration({ name, className, style }: { name: string; className?: string; style?: React.CSSProperties }) {
  const url = photoUrl(name, 1000)
  const [state, setState] = useState<'loading' | 'ok' | 'failed'>('loading')
  if (!url || state === 'failed') return <Drawing name={name} className={className} style={style} />
  return (
    <span className={`ill ${className ?? ''}`} style={style}>
      {state !== 'ok' && <Drawing name={name} />}
      <img src={url} alt="" loading="lazy" draggable={false} onLoad={() => setState('ok')} onError={() => setState('failed')} style={{ opacity: state === 'ok' ? 1 : 0 }} />
    </span>
  )
}

function Drawing({ name, className, style }: { name: string; className?: string; style?: React.CSSProperties }) {
  const uid = useId().replace(/:/g, '')
  const g = (s: string) => `${s}-${uid}`
  const common = { className, style, viewBox: '0 0 400 260', preserveAspectRatio: 'xMidYMid slice' as const, width: '100%', height: '100%' }
  switch (name) {
    case 'render':
      return (
        <svg {...common}>
          <defs>
            <linearGradient id={g('sky')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1d2b5a" /><stop offset=".55" stopColor="#c76b6b" /><stop offset="1" stopColor="#f4b46a" /></linearGradient>
            <linearGradient id={g('water')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3d4f7a" /><stop offset="1" stopColor="#111a33" /></linearGradient>
            <linearGradient id={g('glow')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd998" /><stop offset="1" stopColor="#ff9d4d" /></linearGradient>
          </defs>
          <rect width="400" height="170" fill={`url(#${g('sky')})`} />
          <circle cx="300" cy="150" r="26" fill="#ffd27a" opacity=".7" />
          <g fill="#2a2f4a" opacity=".6"><rect x="10" y="110" width="30" height="60" /><rect x="44" y="96" width="22" height="74" /><rect x="350" y="104" width="40" height="66" /></g>
          <rect y="170" width="400" height="90" fill={`url(#${g('water')})`} />
          <path d="M70 120 L330 112 L345 118 L60 128 Z" fill="#7a5233" />
          <rect x="95" y="126" width="210" height="44" fill={`url(#${g('glow')})`} />
          {[0, 1, 2, 3, 4, 5, 6].map(i => <rect key={i} x={98 + i * 30} y={128} width="3" height="42" fill="#8a5a36" />)}
          <rect x="300" y="118" width="3" height="52" fill="#555" /><rect x="72" y="124" width="3" height="46" fill="#555" />
          <g fill="#1a1a2a">{[120, 160, 200, 250].map((x, i) => <g key={i}><circle cx={x} cy={148} r="4" /><rect x={x - 3} y={152} width="6" height="14" rx="2" /></g>)}</g>
          <rect y="168" width="400" height="5" fill="#6b5a4a" />
          <g opacity=".5">{[0, 1, 2, 3, 4, 5].map(i => <rect key={i} x={110 + i * 30} y={180 + (i % 3) * 8} width="20" height="2" fill="#ffc77a" />)}</g>
        </svg>
      )
    case 'site':
      return (
        <svg {...common}>
          <defs><linearGradient id={g('s')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a9c8e6" /><stop offset="1" stopColor="#e9eef2" /></linearGradient></defs>
          <rect width="400" height="150" fill={`url(#${g('s')})`} />
          <g fill="#8792a0">{[[20, 70, 40], [64, 50, 30], [98, 80, 46], [300, 40, 38], [342, 66, 50]].map(([x, h, w], i) => <rect key={i} x={x} y={150 - h} width={w} height={h} />)}</g>
          <g stroke="#d88b2c" strokeWidth="3" fill="none"><path d="M220 150 V40 H290" /><path d="M220 60 L250 40" /><path d="M280 40 V70" /></g>
          <rect y="150" width="400" height="50" fill="#5f7d96" />
          <g stroke="#8fb0c9" strokeWidth="2" opacity=".6">{[0, 1, 2, 3].map(i => <path key={i} d={`M${i * 100} ${165 + i * 6} q25 -4 50 0 t50 0`} fill="none" />)}</g>
          <rect y="200" width="400" height="60" fill="#8b8072" />
          <g fill="#6f665b">{[...Array(10)].map((_, i) => <rect key={i} x={i * 42} y="200" width="38" height="6" />)}</g>
          <rect x="40" y="214" width="80" height="34" fill="#a8a29a" /><rect x="44" y="218" width="72" height="12" fill="#6fa7c9" />
        </svg>
      )
    case 'sketch':
      return (
        <svg {...common}>
          <rect width="400" height="260" fill="#f6f1e6" />
          <g stroke="#2b3550" fill="none" strokeLinecap="round" strokeWidth="1.6">
            <path d="M40 150 C120 138 260 130 370 140" /><path d="M42 153 C130 142 250 134 368 143" opacity=".5" />
            <path d="M90 152 V210 M300 143 V210 M90 210 H300" /><path d="M330 142 V205" />
            <path d="M30 210 C120 214 280 212 380 208" />
            {[0, 1, 2, 3, 4, 5].map(i => <path key={i} d={`M${110 + i * 32} 150 V208`} opacity=".55" />)}
            <path d="M40 230 q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" opacity=".5" />
            <circle cx="345" cy="60" r="18" opacity=".4" />
          </g>
          <g fill="#c2523f" fontFamily="Caveat, cursive" fontSize="15"><text x="250" y="118">canopy 4.2 m?</text><text x="50" y="40">view from the IJ</text></g>
          <path d="M250 122 L320 138" stroke="#c2523f" strokeWidth="1.2" />
        </svg>
      )
    case 'moodboard':
      return (
        <svg {...common}>
          <rect width="400" height="260" fill="#efe8df" />
          <rect x="16" y="16" width="170" height="130" fill="#b98a5a" /><g stroke="#9c6f43" strokeWidth="3">{[0, 1, 2, 3, 4, 5].map(i => <path key={i} d={`M16 ${30 + i * 22} q85 -10 170 0`} fill="none" />)}</g>
          <rect x="200" y="16" width="90" height="90" fill="#2d5b8a" /><rect x="298" y="16" width="86" height="90" fill="#e8642c" />
          <rect x="200" y="116" width="184" height="128" fill="#d9d1c4" /><text x="214" y="176" fontFamily="Fraunces, serif" fontSize="34" fill="#2b2b2b">Aa</text><text x="214" y="206" fontFamily="Inter" fontSize="12" fill="#555">Rivermark Sans / Serif</text>
          <rect x="16" y="158" width="80" height="86" fill="#f4efe6" stroke="#ccc" /><rect x="106" y="158" width="80" height="86" fill="#c9a77d" />
          <circle cx="56" cy="200" r="22" fill="#2d5b8a" opacity=".85" />
        </svg>
      )
    case 'cat':
      return (
        <svg {...common}>
          <rect width="400" height="260" fill="#e9dccb" />
          <path d="M90 150 L130 250 H300 L330 150 Z" fill="#b48a5a" /><path d="M90 150 H330 L300 170 H120 Z" fill="#9c7448" />
          <text x="150" y="215" fontFamily="Inter" fontWeight="700" fontSize="14" fill="#7a5530">DRUKKERIJ JORDAAN</text>
          <ellipse cx="210" cy="140" rx="70" ry="40" fill="#e3a149" />
          <circle cx="210" cy="104" r="38" fill="#eaa954" /><path d="M178 80 L184 50 L202 72 Z M242 80 L236 50 L218 72 Z" fill="#eaa954" />
          <circle cx="196" cy="102" r="5" fill="#2b2b2b" /><circle cx="224" cy="102" r="5" fill="#2b2b2b" /><path d="M206 116 q4 4 8 0" stroke="#2b2b2b" fill="none" strokeWidth="2" />
          <g stroke="#c9822e" strokeWidth="4" opacity=".6"><path d="M180 140 q30 10 60 0" fill="none" /></g>
        </svg>
      )
    case 'tree':
      return (
        <svg {...common}>
          <rect width="400" height="260" fill="#16352c" />
          {[0, 1, 2].map(i => <g key={i} transform={`translate(${70 + i * 120} 20)`}><path d="M60 0 L110 180 H10 Z" fill={['#2f6b4f', '#3a7d5c', '#2a5e46'][i]} /><rect x="52" y="180" width="16" height="30" fill="#5b3b25" /><text x="60" y="232" textAnchor="middle" fill="#cde6d8" fontFamily="Inter" fontSize="13">{['150 cm', '175 cm', '200 cm'][i]}</text>{[...Array(6)].map((_, j) => <circle key={j} cx={30 + (j * 37) % 70} cy={60 + j * 20} r="4" fill={['#f2c14e', '#e85d4a', '#fff'][j % 3]} />)}</g>)}
        </svg>
      )
    case 'timber':
      return (
        <svg {...common}>
          <rect width="400" height="260" fill="#d6b48b" />
          {[...Array(7)].map((_, i) => <rect key={i} y={i * 38} width="400" height="34" fill={i % 2 ? '#c9a274' : '#dcbb91'} />)}
          <g stroke="#a77d4f" opacity=".5" fill="none">{[...Array(14)].map((_, i) => <path key={i} d={`M0 ${10 + i * 19} q100 ${i % 2 ? 6 : -6} 200 0 t200 0`} />)}</g>
        </svg>
      )
    case 'restaurant':
      return (
        <svg {...common}>
          <rect width="400" height="260" fill="#3a2418" />
          <rect x="30" y="30" width="340" height="120" fill="#f2c27a" opacity=".25" />
          {[0, 1, 2, 3].map(i => <circle key={i} cx={70 + i * 90} cy="60" r="10" fill="#ffd79a" />)}
          <rect x="40" y="170" width="320" height="16" fill="#7a4a2a" /><g fill="#f5efe6">{[0, 1, 2, 3, 4].map(i => <circle key={i} cx={70 + i * 65} cy="166" r="12" />)}</g>
        </svg>
      )
    case 'type':
      return (
        <svg {...common}>
          <rect width="400" height="260" fill="#f3ede4" />
          <text x="24" y="150" fontFamily="Fraunces, serif" fontSize="120" fill="#2c2340">Rg</text>
          <text x="230" y="90" fontFamily="Fraunces, serif" fontSize="22" fill="#6a5a8a">Rivermark</text>
          <text x="230" y="118" fontFamily="Inter" fontSize="12" fill="#6a5a8a">Light · Regular · Medium</text>
          <text x="24" y="210" fontFamily="Fraunces, serif" fontStyle="italic" fontSize="20" fill="#2c2340">The quick brown fox jumps over the IJ</text>
        </svg>
      )
    case 'plan':
    default:
      return (
        <svg {...common}>
          <rect width="400" height="260" fill="#f7f7f5" />
          <g stroke="#333" strokeWidth="5" fill="none"><rect x="40" y="40" width="320" height="180" /><path d="M230 40 V220 M230 110 H360 M300 110 V220" /></g>
        </svg>
      )
  }
}
