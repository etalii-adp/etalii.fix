// Deeper than the app: a document opens up into its elements (paragraphs, images,
// pasted clips), each with its own links and complete history. Scrub time, undo and
// redo per element, or restore any earlier version.

import { useEffect, useMemo, useState } from 'react'
import { ArrowUndo20Regular, ArrowRedo20Regular, Play20Regular, Pause20Regular, History20Regular } from '@fluentui/react-icons'
import type { DocBlock, DocData, Entity, Revision } from '../../bricks/data/types'
import type { AppHost } from '../../bricks/apps'
import type { Edge } from '../../bricks/data/graph'
import { AppIcon, Avatar, fmt, who } from '../../bricks/ui'
import { Illustration } from '../../bricks/ui/Illustration'

const CW = 600

function diff(a: string, b: string) {
  const A = a.split(/(\s+)/), B = b.split(/(\s+)/)
  const m = A.length, n = B.length
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0))
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const out: { t: 'same' | 'del' | 'ins'; s: string }[] = []
  let i = 0, j = 0
  while (i < m && j < n) { if (A[i] === B[j]) { out.push({ t: 'same', s: A[i] }); i++; j++ } else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ t: 'del', s: A[i++] }); else out.push({ t: 'ins', s: B[j++] }) }
  while (i < m) out.push({ t: 'del', s: A[i++] })
  while (j < n) out.push({ t: 'ins', s: B[j++] })
  return out
}

/** asOf: when the Changes timeline is browsing, show the document as it was at that moment. */
export function ElementView({ entity, host, asOf }: { entity: Entity; host: AppHost; edges: Edge[]; asOf?: string }) {
  const doc = entity.data as DocData
  const [restored, setRestored] = useState<Record<string, Revision>>({})
  const blocks: DocBlock[] = useMemo(() => doc.blocks.map(b => restored[b.id] ? { ...b, revisions: [...b.revisions, restored[b.id]] } : b), [doc, restored])
  const ticks = useMemo(() => [...new Set(blocks.flatMap(b => b.revisions.map(r => r.t)))].sort(), [blocks])
  const [T, setT] = useState(ticks.length - 1)
  const [sel, setSel] = useState<string>(blocks.find(b => b.revisions.length > 1)?.id ?? blocks[0].id)
  const [playing, setPlaying] = useState(false)
  useEffect(() => { setT(ticks.length - 1) }, [ticks.length])
  useEffect(() => {
    if (!playing) return
    const h = setInterval(() => setT(t => { if (t >= ticks.length - 1) { setPlaying(false); return t } return t + 1 }), 900)
    return () => clearInterval(h)
  }, [playing, ticks.length])
  // the Changes timeline drives the document's time while it is open
  useEffect(() => {
    if (!asOf) return
    let j = -1
    ticks.forEach((t, i) => { if (t <= asOf) j = i })
    setT(Math.max(0, j)); setPlaying(false)
  }, [asOf, ticks])
  const now = asOf && asOf < ticks[0] ? asOf : ticks[T]

  // positions
  let y = 30
  const placed = blocks.map((b, i) => {
    const r = b.revisions.filter(r => r.t <= now).at(-1)
    const text = (r ?? b.revisions[0]).text
    const h = b.type === 'image' ? 250 : b.type === 'h1' ? 74 : b.type === 'h2' ? 58 : 58 + Math.ceil(text.length / 64) * 23
    const p = { b, r, text, x: 40 + (i % 2) * 70, y, h, changed: b.revisions.some(rv => rv.t === now) }
    y += h + 34
    return p
  })
  const sources = placed.flatMap(p => {
    const s: { id: string; ent?: Entity; label: string; person?: string; y: number; from: typeof p }[] = []
    if (p.b.source) { const ent = host.entities.find(e => e.id === p.b.source); if (ent) s.push({ id: `${p.b.id}-src`, ent, label: ent.app === 'clip' ? 'clip' : 'from', y: p.y + p.h / 2, from: p }) }
    if (p.b.source?.startsWith('cl-')) { const clip = host.entities.find(e => e.id === p.b.source); const orig = clip && host.entities.find(e => e.id === clip.data.from); if (orig) s.push({ id: `${p.b.id}-orig`, ent: orig, label: 'copied from', y: p.y + p.h / 2 + 64, from: p }) }
    if (p.b.comment) s.push({ id: `${p.b.id}-c`, person: p.b.comment.by, label: 'comment', y: p.y + p.h / 2 + (p.b.source ? 128 : 0), from: p })
    const editors = [...new Set(p.b.revisions.map(r => r.by))].filter(x => x !== host.persona)
    editors.forEach((ed, k) => s.push({ id: `${p.b.id}-e${k}`, person: ed, label: 'edited by', y: p.y + p.h / 2 - 50 - k * 50, from: p }))
    return s
  })
  // de-overlap source chips
  sources.sort((a, b) => a.y - b.y)
  for (let i = 1; i < sources.length; i++) if (sources[i].y - sources[i - 1].y < 56) sources[i].y = sources[i - 1].y + 56
  const SX = CW + 240
  const selB = blocks.find(b => b.id === sel)!
  const totalH = Math.max(y, (sources.at(-1)?.y ?? 0) + 60)

  return (
    <div className="ev">
      <div className="ev-canvas">
        <div className="ev-inner" style={{ height: totalH }}>
          <svg className="ev-lines" width={SX + 360} height={totalH}>
            <path d={placed.map((p, i) => `${i ? 'L' : 'M'}${p.x + 18} ${p.y + p.h / 2}`).join(' ')} className="spine" />
            {sources.map(s => { const x1 = s.from.x + CW, y1 = s.from.y + s.from.h / 2; return <path key={s.id} d={`M${x1} ${y1} C${x1 + 120} ${y1} ${SX - 120} ${s.y} ${SX} ${s.y}`} className={`src ${s.from.b.id === sel ? 'on' : ''}`} /> })}
          </svg>
          {placed.map(p => (
            <button key={p.b.id} className={`ev-el t-${p.b.type} ${sel === p.b.id ? 'on' : ''} ${!p.r ? 'ghost' : ''} ${p.changed ? 'changed' : ''}`} style={{ left: p.x, top: p.y, width: CW, height: p.h }} onClick={() => setSel(p.b.id)}>
              <span className="ev-kind">{p.b.type === 'p' ? '¶' : p.b.type === 'list' ? '☰' : p.b.type === 'quote' ? '❝' : p.b.type === 'image' ? '▣' : p.b.type.toUpperCase()}</span>
              {p.b.type === 'image' ? <Illustration name={p.b.image!} /> : <span className="ev-text">{p.text}</span>}
              <span className="ev-meta">{p.b.revisions.length} version{p.b.revisions.length > 1 ? 's' : ''} · {p.r ? `${who(p.r.by).short}, ${fmt.dayTime(p.r.t)}` : 'not written yet'}</span>
            </button>
          ))}
          {sources.map(s => (
            <button key={s.id} className="ev-src" style={{ left: SX, top: s.y - 22 }} onClick={() => s.ent && host.open(s.ent.id, entity.id, 'mentions')}>
              {s.ent ? <AppIcon app={s.ent.app} size={24} /> : <Avatar who={s.person!} size={24} />}
              <span><small>{s.label}</small><b>{s.ent?.title ?? who(s.person!).name}</b></span>
            </button>
          ))}
        </div>
      </div>
      <aside className="ev-hist">
        <h4><History20Regular /> History of this element</h4>
        <div className="ev-revs">
          {selB.revisions.map((r, i) => {
            const prev = selB.revisions[i - 1]
            const vis = r.t <= now
            return (
              <div key={i} className={`ev-rev ${vis ? '' : 'future'} ${r.t === now ? 'now' : ''}`} onClick={() => setT(ticks.indexOf(r.t))}>
                <header><Avatar who={r.by} size={22} /><b>{who(r.by).short}</b><time>{fmt.dayTime(r.t)}</time></header>
                {r.note && <em>{r.note}</em>}
                <p>{prev ? diff(prev.text, r.text).map((d, j) => <span key={j} className={d.t}>{d.s}{d.t === 'del' ? ' ' : ''}</span>) : r.text}</p>
                {i < selB.revisions.length - 1 && <button className="ev-restore" onClick={e => { e.stopPropagation(); setRestored(s => ({ ...s, [selB.id]: { t: '2026-12-18T16:30', by: host.persona, text: r.text, note: `Restored version from ${fmt.dayTime(r.t)}` } })) }}>Restore this version</button>}
              </div>
            )
          })}
          {selB.comment && <div className="ev-rev comment"><header><Avatar who={selB.comment.by} size={22} /><b>{who(selB.comment.by).short}</b><time>{fmt.dayTime(selB.comment.t)}</time></header><p>💬 {selB.comment.text}</p></div>}
        </div>
      </aside>
      <footer className="ev-time">
        <button onClick={() => setT(t => Math.max(0, t - 1))} title="Undo (step back)"><ArrowUndo20Regular /></button>
        <button onClick={() => setT(t => Math.min(ticks.length - 1, t + 1))} title="Redo (step forward)"><ArrowRedo20Regular /></button>
        <button onClick={() => { if (T >= ticks.length - 1) setT(0); setPlaying(p => !p) }}>{playing ? <Pause20Regular /> : <Play20Regular />}</button>
        <div className="ev-track">
          <input type="range" min={0} max={ticks.length - 1} value={T} onChange={e => setT(+e.target.value)} />
          <div className="ev-ticks">{ticks.map((t, i) => { const by = blocks.flatMap(b => b.revisions).find(r => r.t === t)!.by; return <i key={t} style={{ left: `${(i / Math.max(1, ticks.length - 1)) * 100}%`, background: `hsl(${who(by).hue} 70% 60%)` }} title={`${who(by).short} · ${fmt.dayTime(t)}`} /> })}</div>
        </div>
        <span className="ev-now">{fmt.date(now)} · {fmt.time(now)}<small>{T + 1} of {ticks.length} changes</small></span>
      </footer>
    </div>
  )
}
