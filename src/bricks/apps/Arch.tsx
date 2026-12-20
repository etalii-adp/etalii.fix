import { memo, useState } from 'react'
import { Cube20Regular, Ruler20Regular, Grid20Regular, Eye16Regular, Square20Regular, Cursor20Regular } from '@fluentui/react-icons'
import type { AppProps } from './types'
import type { ArchData } from '../data/types'

const S = 22 // px per metre
const ROOMS = [
  { id: 'hall', name: 'Multipurpose hall', x: 0, y: 0, w: 14, h: 13, finish: 'Oak strip floor', height: '5.8 – 7.4 m' },
  { id: 'cafe', name: 'Kitchen & café', x: 14, y: 0, w: 10, h: 4.5, finish: 'Terrazzo', height: '3.2 m' },
  { id: 'work', name: 'Workshop', x: 14, y: 4.5, w: 6, h: 5, finish: 'Polished concrete', height: '3.2 m' },
  { id: 'store', name: 'Storage & technical', x: 20, y: 4.5, w: 4, h: 6, finish: 'Concrete', height: '3.2 m' },
  { id: 'foyer', name: 'Foyer & toilets', x: 14, y: 9.5, w: 6, h: 3.5, finish: 'Terrazzo', height: '3.2 m' },
]
const TABS = ['Architecture', 'Structure', 'Systems', 'Insert', 'Annotate', 'Massing', 'View', 'Manage']

export const Arch = memo(function Arch({ entity, host }: AppProps) {
  const d = entity.data as ArchData
  const [sel, setSel] = useState<string | null>('hall')
  const [tool, setTool] = useState('Modify')
  const room = ROOMS.find(r => r.id === sel)
  const other = host.entities.find(e => e.app === 'arch' && e.id !== entity.id)
  return (
    <div className="app arch">
      <div className="ar-title"><span className="ar-logo">A</span> Archform — Houthaven.amod — {d.level}</div>
      <div className="ar-tabs">{TABS.map((t, i) => <span key={t} className={i === 0 ? 'on' : ''}>{t}</span>)}</div>
      <div className="ar-ribbon">
        {[['Modify', <Cursor20Regular />], ['Wall', <Square20Regular />], ['Door', '⌒'], ['Window', '▭'], ['Column', '▪'], ['Roof', '⌂'], ['Room', '▦'], ['Dimension', <Ruler20Regular />], ['Grid', <Grid20Regular />]].map(([n, ic]: any) => (
          <button key={n} className={tool === n ? 'on' : ''} onClick={() => setTool(n)}><span>{ic}</span><small>{n}</small></button>
        ))}
      </div>
      <div className="ar-main">
        <aside className="ar-left">
          <section><h5>Properties</h5>
            {d.view === 'plan' && room ? <table><tbody>
              <tr><th colSpan={2}>Room</th></tr>
              <tr><td>Name</td><td>{room.name}</td></tr><tr><td>Area</td><td>{(room.w * room.h).toFixed(0)} m²</td></tr>
              <tr><td>Level</td><td>Level 0</td></tr><tr><td>Finish</td><td>{room.finish}</td></tr><tr><td>Height</td><td>{room.height}</td></tr><tr><td>Phase</td><td>New construction</td></tr>
            </tbody></table> : <table><tbody><tr><th colSpan={2}>Section</th></tr><tr><td>View</td><td>Section A-A</td></tr><tr><td>Scale</td><td>{d.scale}</td></tr><tr><td>Canopy</td><td>4.2 m cantilever</td></tr><tr><td>CLT roof</td><td>240 mm</td></tr><tr><td>Max height</td><td>9.5 m +NAP</td></tr></tbody></table>}
          </section>
          <section><h5>Project browser</h5>
            <ul className="ar-tree">
              <li>▾ Views (all)</li>
              <li className="i1">▾ Floor plans</li>
              <li className={`i2 ${d.view === 'plan' ? 'on' : ''}`} onClick={() => d.view !== 'plan' && other && host.open(other.id, entity.id, 'about')}>Level 0</li>
              <li className="i2">Level 1 (roof)</li>
              <li className="i1">▾ Sections</li>
              <li className={`i2 ${d.view === 'section' ? 'on' : ''}`} onClick={() => d.view !== 'section' && other && host.open(other.id, entity.id, 'about')}>Section A-A</li>
              <li className="i1">▸ 3D views</li><li className="i1">▸ Sheets</li><li className="i1">▸ Schedules</li>
            </ul>
          </section>
        </aside>
        <div className="ar-canvas">
          {d.view === 'plan' ? <Plan sel={sel} onSel={setSel} /> : <Section />}
          <div className="ar-viewcube"><Cube20Regular /><span>TOP</span></div>
        </div>
      </div>
      <footer className="ar-status"><span>{d.scale}</span><span><Eye16Regular /> Medium detail</span><span>Fleur de Wit synced 10:15</span><span className="grow" /><span>Click to select · Tool: {tool}</span></footer>
    </div>
  )
})

function Plan({ sel, onSel }: { sel: string | null; onSel: (s: string) => void }) {
  const ox = 70, oy = 60
  const grid = [0, 7, 14, 20, 24]
  return (
    <svg viewBox="0 0 680 560" className="ar-svg">
      <rect width="680" height="560" fill="#fbfbf8" />
      <rect x="0" y={oy + 17.6 * S} width="680" height="120" fill="#dde9f1" />
      <text x="600" y={oy + 19.5 * S} fill="#7f9bb2" fontSize="13">IJ</text>
      {grid.map((g, i) => <g key={g}><line x1={ox + g * S} y1={20} x2={ox + g * S} y2={oy + 18 * S} stroke="#c33" strokeDasharray="10 4 2 4" strokeWidth=".6" /><circle cx={ox + g * S} cy={16} r={10} fill="#fff" stroke="#c33" /><text x={ox + g * S} y={20} textAnchor="middle" fontSize="11" fill="#c33">{'ABCDE'[i]}</text></g>)}
      <g transform={`translate(${ox} ${oy})`}>
        {ROOMS.map(r => (
          <g key={r.id} onClick={() => onSel(r.id)} style={{ cursor: 'pointer' }}>
            <rect x={r.x * S} y={r.y * S} width={r.w * S} height={r.h * S} fill={sel === r.id ? '#cfe3ff' : '#f3efe6'} stroke={sel === r.id ? '#2f7de1' : 'none'} strokeWidth="2" />
            <text x={(r.x + r.w / 2) * S} y={(r.y + r.h / 2) * S} textAnchor="middle" fontSize="11" fill="#333" fontWeight="600">{r.name}</text>
            <text x={(r.x + r.w / 2) * S} y={(r.y + r.h / 2) * S + 14} textAnchor="middle" fontSize="10" fill="#777">{(r.w * r.h).toFixed(0)} m²</text>
          </g>
        ))}
        <g stroke="#222" strokeWidth="6" fill="none" strokeLinecap="square">
          <rect x="0" y="0" width={24 * S} height={13 * S} />
          <path d={`M${14 * S} 0 V${3 * S} M${14 * S} ${4.5 * S} V${13 * S} M${14 * S} ${4.5 * S} H${17 * S} M${18.5 * S} ${4.5 * S} H${24 * S} M${20 * S} ${4.5 * S} V${9.5 * S} M${14 * S} ${9.5 * S} H${20 * S} M${20 * S} ${10.5 * S} H${24 * S}`} />
        </g>
        <g stroke="#fbfbf8" strokeWidth="7"><path d={`M${2 * S} ${13 * S} H${12 * S}`} /><path d={`M${16 * S} ${13 * S} H${18 * S}`} /></g>
        <g stroke="#6aa6d6" strokeWidth="2"><path d={`M${2 * S} ${13 * S} H${12 * S}`} /></g>
        <g stroke="#222" strokeWidth="1" fill="none"><path d={`M${16 * S} ${13 * S} A ${2 * S} ${2 * S} 0 0 1 ${18 * S} ${15 * S}`} /><path d={`M${14 * S} ${3 * S} A ${1.5 * S} ${1.5 * S} 0 0 0 ${15.5 * S} ${4.5 * S}`} /></g>
        <rect x={-1 * S} y={13 * S} width={26 * S} height={4.2 * S} fill="none" stroke="#555" strokeDasharray="8 5" />
        <text x={0} y={17.6 * S} fontSize="10" fill="#555" dy="-4">Roof canopy above, cantilever 4.2 m</text>
        {[4, 20].map(x => <rect key={x} x={x * S - 4} y={17.2 * S - 4} width="8" height="8" fill="#222" />)}
        <g stroke="#555" strokeWidth=".8" fontSize="10" fill="#555">
          <line x1="0" y1={-22} x2={24 * S} y2={-22} /><text x={12 * S} y={-26} textAnchor="middle" stroke="none">24 000</text>
          <line x1={-24} y1="0" x2={-24} y2={13 * S} /><text x={-28} y={6.5 * S} textAnchor="middle" stroke="none" transform={`rotate(-90 ${-28} ${6.5 * S})`}>13 000</text>
        </g>
        <g fill="#c33" fontSize="12" fontWeight="700"><path d={`M${7 * S} ${-4} v-10 l8 10 z`} /><text x={7 * S + 10} y={-6}>A</text><path d={`M${7 * S} ${18.6 * S} v10 l8 -10 z`} /><line x1={7 * S} y1={0} x2={7 * S} y2={18.6 * S} stroke="#c33" strokeDasharray="14 6" /></g>
      </g>
    </svg>
  )
}

function Section() {
  const S2 = 26, base = 400, ox = 80
  const y = (m: number) => base - m * S2
  return (
    <svg viewBox="0 0 680 560" className="ar-svg">
      <rect width="680" height="560" fill="#fbfbf8" />
      <rect x="0" y={y(-0.6)} width="680" height="200" fill="#dde9f1" />
      <rect x="0" y={y(0)} width={ox + 13 * S2 + 4.6 * S2} height={0.6 * S2} fill="#b9b2a5" />
      <line x1="0" y1={y(9.5)} x2="680" y2={y(9.5)} stroke="#d33" strokeDasharray="12 6" strokeWidth="1.5" />
      <text x="10" y={y(9.5) - 8} fill="#d33" fontSize="12" fontWeight="700">Max. building height 9.5 m +NAP (omgevingsplan art. 4.2)</text>
      <path d={`M${ox} ${y(0)} V${y(5.8)} L${ox + 13 * S2} ${y(7.4)} L${ox + 17.2 * S2} ${y(7.9)}`} fill="none" stroke="#7a5233" strokeWidth="9" />
      <path d={`M${ox + 13 * S2} ${y(0)} V${y(2.6)}`} stroke="#6aa6d6" strokeWidth="4" />
      <path d={`M${ox + 13 * S2} ${y(2.6)} V${y(7.4)}`} stroke="#7a5233" strokeWidth="7" />
      <line x1={ox + 16.8 * S2} y1={y(0)} x2={ox + 16.8 * S2} y2={y(7.85)} stroke="#333" strokeWidth="3" />
      <rect x={ox} y={y(0)} width={13 * S2} height="8" fill="#888" />
      <g stroke="#555" strokeWidth=".8" fontSize="11" fill="#555">
        <line x1={ox + 13 * S2} y1={y(8.8)} x2={ox + 17.2 * S2} y2={y(8.8)} /><text x={ox + 15.1 * S2} y={y(8.8) - 6} textAnchor="middle" stroke="none">4 200</text>
        <line x1={ox - 30} y1={y(0)} x2={ox - 30} y2={y(5.8)} /><text x={ox - 36} y={y(3)} textAnchor="end" stroke="none">5 800</text>
      </g>
      <g fontSize="11" fill="#333"><text x={ox + 5 * S2} y={y(2.5)}>Multipurpose hall</text><text x={ox + 13.4 * S2} y={y(1)}>Quay</text><text x="600" y={y(-1.6)} fill="#7f9bb2">IJ</text></g>
      <g fill="#333">{[2, 5, 8].map(m => <g key={m}><circle cx={ox + 14.5 * S2 + m * 3} cy={y(0) - 12} r="4" /><rect x={ox + 14.5 * S2 + m * 3 - 3} y={y(0) - 8} width="6" height="8" /></g>)}</g>
      <text x="20" y="540" fontSize="12" fill="#888">Section A-A · 1:100 · CLT 240 mm roof panels per Kraan Constructie, 18 Dec</text>
    </svg>
  )
}
