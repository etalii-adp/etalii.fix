import { memo, useState } from 'react'
import { Cursor20Regular, TextT20Regular, Shapes20Regular, Pen20Regular, Image24Regular, LockClosed16Regular, Eye16Regular, Layer20Regular, Comment16Regular } from '@fluentui/react-icons'
import type { AppProps } from './types'
import type { DesignData } from '../data/types'
import { Avatar, fmt, who } from '../ui'
import { Illustration } from '../ui/Illustration'

export const Design = memo(function Design({ entity, host }: AppProps) {
  const d = entity.data as DesignData
  const [layer, setLayer] = useState<string | null>(d.layers[0]?.id ?? null)
  const [tool, setTool] = useState('select')
  const [panel, setPanel] = useState<'props' | 'comments'>(d.comments ? 'comments' : 'props')
  const shared = entity.visibleTo.length > 1
  const other = host.persona === 'sander' ? 'noor' : 'sander'
  const L = d.layers.find(l => l.id === layer)
  return (
    <div className="app design" data-sel={layer ?? ''}>
      <header className="dz-top">
        <span className="dz-logo">◐</span><b>{entity.title}</b><small>{d.format}</small><span className="grow" />
        {shared && <span className="dz-presence"><Avatar who={other} size={24} ring status="available" /><small>{who(other).short} is viewing “Cover”</small></span>}
        <button className="dz-export">Export</button>
      </header>
      <div className="dz-main">
        <nav className="dz-tools">{[['select', <Cursor20Regular />], ['text', <TextT20Regular />], ['shape', <Shapes20Regular />], ['pen', <Pen20Regular />], ['image', <Image24Regular />]].map(([k, ic]: any) => <button key={k} className={tool === k ? 'on' : ''} onClick={() => setTool(k)}>{ic}</button>)}</nav>
        <aside className="dz-layers">
          <h5><Layer20Regular /> Layers</h5>
          {d.layers.map(l => <div key={l.id} className={`dz-layer ${layer === l.id ? 'on' : ''}`} onClick={() => setLayer(l.id)}><span className={`k ${l.kind}`} />{l.name}<span className="grow" />{l.locked ? <LockClosed16Regular /> : <Eye16Regular />}</div>)}
          <h5>Artboards</h5>
          {d.artboards.map(a => <div key={a.id} className="dz-layer">▭ {a.name}</div>)}
        </aside>
        <div className="dz-canvas">
          <div className="dz-boards">{d.artboards.map(a => <figure key={a.id} className={`dz-board t-${a.template}`}><figcaption>{a.name}</figcaption><Template t={a.template} onPick={setLayer} /></figure>)}</div>
          {shared && <div className="dz-cursor" style={{ ['--h' as any]: who(other).hue }}><svg width="18" height="18" viewBox="0 0 18 18"><path d="M1 1 L16 7 L9 9 L7 16 Z" fill="currentColor" /></svg><span>{who(other).short}</span></div>}
        </div>
        <aside className="dz-props">
          <nav><button className={panel === 'props' ? 'on' : ''} onClick={() => setPanel('props')}>Properties</button><button className={panel === 'comments' ? 'on' : ''} onClick={() => setPanel('comments')}><Comment16Regular /> Comments</button></nav>
          {panel === 'props' ? <div className="dz-pp">
            <h6>{L?.name ?? 'Nothing selected'}</h6>
            <label>X <input defaultValue="12 mm" /></label><label>Y <input defaultValue="18 mm" /></label><label>W <input defaultValue="124 mm" /></label><label>H <input defaultValue="64 mm" /></label>
            <h6>Fill</h6><div className="dz-swatches">{['#1f3a5f', '#2d5b8a', '#e8642c', '#f2e6d4', '#b98a5a', '#ffffff'].map(c => <span key={c} style={{ background: c }} />)}</div>
            <h6>Type</h6><p className="mono">Rivermark Sans · Medium · 28/32</p>
          </div> : <div className="dz-comments">{(d.comments ?? []).map((c, i) => <div key={i} className="dz-comment"><header><Avatar who={c.by} size={22} /> <b>{who(c.by).short}</b><time>{fmt.dayTime(c.t)}</time></header><p>{c.text}</p></div>)}{!d.comments?.length && <p className="muted">No comments.</p>}<textarea placeholder="Reply…" /></div>}
        </aside>
      </div>
    </div>
  )
})

function Template({ t, onPick }: { t: string; onPick: (id: string) => void }) {
  const pick = (id: string) => (e: React.MouseEvent) => { e.stopPropagation(); onPick(id) }
  switch (t) {
    case 'cover': return <div className="tp cover"><div className="img" data-layer="l3" onClick={pick('l3')}><Illustration name="render" /></div><div className="wave" data-layer="l4" onClick={pick('l4')} /><h1 data-layer="l1" onClick={pick('l1')}>Houthaven<br />Pavilion</h1><p className="q" data-layer="l2" onClick={pick('l2')}>“A living room for the neighbourhood.”</p></div>
    case 'inside': return <div className="tp inside"><h2>A timber pavilion on the quay</h2><div className="plan" data-layer="l5" onClick={pick('l5')}><Illustration name="plan" /></div><p data-layer="l5" onClick={pick('l5')}>A timber pavilion on the Houthaven quay, with a hall, a café and a workshop for everyone in the neighbourhood. Its roof canopy frames the view over the IJ.</p></div>
    case 'back': return <div className="tp back"><h2>Come and think along</h2><p data-layer="l6" onClick={pick('l6')}><b>Thursday 17 December · 19:30</b><br />Buurthuis Houthaven<br />Danzigerkade 7<br />Coffee and oliebollen from 19:00</p><span className="logo" data-layer="l7" onClick={pick('l7')}>Buurthuis<br />Houthaven</span></div>
    case 'poster': return <div className="tp poster"><div className="img" data-layer="q2" onClick={pick('q2')}><Illustration name="render" /></div><h1 data-layer="q1" onClick={pick('q1')}>Think along about the new pavilion</h1><div className="date" data-layer="q3" onClick={pick('q3')}>Thu 17 Dec<br /><b>19:30</b></div><div className="qr" data-layer="q4" onClick={pick('q4')} /></div>
    case 'invite': return <div className="tp invite"><div className="border" data-layer="w3" onClick={pick('w3')} /><h1 data-layer="w1" onClick={pick('w1')}>Sanne<br /><i>&amp;</i><br />Thijs</h1><p data-layer="w2" onClick={pick('w2')}>Friday 22 May 2027<br />Hofje, Utrecht</p></div>
    default: return null
  }
}
