import { memo } from 'react'
import { Location24Regular, Navigation20Regular, Search20Regular } from '@fluentui/react-icons'
import type { AppProps } from './types'
import type { PlaceData } from '../data/types'
import { AppIcon } from '../ui'

/** Stylised map of Amsterdam: the IJ, the canal ring, Haarlem far west, Utrecht far south-east. */
export const Places = memo(function Places({ entity, host }: AppProps) {
  const p = entity.data as PlaceData
  const places = host.entities.filter(e => e.app === 'map')
  const here = host.related(entity.id).filter(e => e.app !== 'map')
  return (
    <div className="app places">
      <div className="mp-map">
        <svg viewBox="0 0 1000 640" preserveAspectRatio="xMidYMid slice">
          <rect width="1000" height="640" fill="#eef1ea" />
          <path d="M0 150 C200 170 330 120 470 150 S760 220 1000 170 V250 C760 290 620 220 470 225 S220 230 0 230 Z" fill="#a9cfe6" />
          {[0, 1, 2, 3].map(i => <path key={i} d={`M${330 - i * 22} ${250 + i * 8} Q ${500} ${520 + i * 30} ${690 + i * 22} ${250 + i * 8}`} fill="none" stroke="#a9cfe6" strokeWidth="9" />)}
          <path d="M520 640 C560 520 610 420 700 330 S900 260 1000 300" fill="none" stroke="#a9cfe6" strokeWidth="22" />
          <rect x="250" y="410" width="160" height="110" rx="20" fill="#cfe6c5" /><text x="330" y="470" textAnchor="middle" fontSize="16" fill="#6a8a5a">Vondelpark</text>
          <g fontFamily="Inter" fontSize="15" fill="#7a8a99"><text x="430" y="200">IJ</text><text x="760" y="600">Amstel</text></g>
          <g stroke="#fff" strokeWidth="5" fill="none" opacity=".9"><path d="M0 330 H1000" /><path d="M500 260 V640" /><path d="M120 640 L380 260" /></g>
          {places.map(pl => {
            const d = pl.data as PlaceData
            const on = pl.id === entity.id
            return (
              <g key={pl.id} transform={`translate(${d.x * 1000} ${d.y * 640})`} onClick={() => !on && host.open(pl.id, entity.id, 'episode')} style={{ cursor: 'pointer' }}>
                <circle r={on ? 26 : 9} fill={on ? '#2b8a5a' : '#567'} opacity={on ? 0.2 : 0.9} />
                {on && <path d="M0 -6 C-14 -26 -16 -44 0 -48 C16 -44 14 -26 0 -6 Z" fill="#2b8a5a" transform="translate(0 6)" />}
                <text y={on ? -50 : -14} textAnchor="middle" fontSize={on ? 18 : 13} fontWeight={on ? 700 : 500} fill="#234">{pl.title}</text>
              </g>
            )
          })}
        </svg>
        <div className="mp-search"><Search20Regular /> Search places</div>
      </div>
      <aside className="mp-card">
        <h2>{entity.title}</h2>
        <p className="muted">{entity.subtitle}</p>
        <p className="row"><Location24Regular /> {p.address}</p>
        <button className="primary"><Navigation20Regular /> Directions</button>
        {p.note && <p className="mp-note">{p.note}</p>}
        <h4>What happened here</h4>
        {here.map(e => <button key={e.id} className="pp-row" onClick={() => host.open(e.id, entity.id, 'place')}><AppIcon app={e.app} size={22} /><span>{e.title}</span></button>)}
      </aside>
    </div>
  )
})
