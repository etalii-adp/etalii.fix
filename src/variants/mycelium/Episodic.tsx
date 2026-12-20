// Ctrl+Space: an episodic Alt+Tab. Work is shown in the order it happened,
import { ENTITY_PHOTO } from '../../bricks/ui/photos'
// grouped into episodes (moments), with cues (who, where, when) to recall by.

import { useEffect, useMemo, useRef } from 'react'
import type { Entity, PersonaId } from '../../bricks/data/types'
import type { Visit } from '../../bricks/data/graph'
import { CHANGE_LABEL, type ChangeKind } from '../../bricks/data/changes'
import { AppIcon, Avatar, fmt, who } from '../../bricks/ui'
import { Illustration } from '../../bricks/ui/Illustration'

export interface Episode { key: string; start: string; end: string; idx: number[]; place?: string; people: string[] }

export function buildEpisodes(visits: Visit[], byId: Map<string, Entity>): Episode[] {
  const out: Episode[] = []
  visits.forEach((v, i) => {
    const cur = out.at(-1)
    const gap = cur ? (+new Date(v.t) - +new Date(cur.end)) / 60000 : Infinity
    if (!cur || gap > 45 || v.t.slice(0, 10) !== cur.end.slice(0, 10)) out.push({ key: `${v.t}-${i}`, start: v.t, end: v.t, idx: [i], people: [] })
    else { cur.end = v.t; cur.idx.push(i) }
  })
  for (const ep of out) {
    const places = new Map<string, number>()
    const people = new Set<string>()
    for (const i of ep.idx) {
      const e = byId.get(visits[i].id)!
      if (e.place) places.set(e.place, (places.get(e.place) ?? 0) + 1)
      if (e.app === 'map') places.set(e.id, (places.get(e.id) ?? 0) + 2)
      e.people?.forEach(p => people.add(p))
      if (e.app === 'people') people.add(e.id)
    }
    ep.place = [...places.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
    ep.people = [...people].filter(p => byId.has(p)).slice(0, 4)
  }
  return out
}

type TL = Visit & { kind?: ChangeKind }
interface Props {
  mode: 'activity' | 'changes'; onMode: (m: 'activity' | 'changes') => void; scope?: string
  visits: TL[]; index: number; byId: Map<string, Entity>; cue: string | null; persona: PersonaId; episodes: Episode[]
  onPick: (i: number) => void; onCommit: (id: string) => void; onCancel: () => void; onCue: (id: string | null) => void
}

export function Episodic({ mode, onMode, scope, visits, index, byId, cue, persona, episodes, onPick, onCommit, onCancel, onCue }: Props) {
  const i = Math.max(0, Math.min(index, visits.length - 1))
  const cur = visits[i]
  const curE = cur && byId.get(cur.id)
  const curEp = episodes.find(ep => ep.idx.includes(i))
  const selRef = useRef<HTMLButtonElement>(null)
  const stripRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = selRef.current, strip = stripRef.current
    if (!el || !strip) return
    const a = el.getBoundingClientRect(), b = strip.getBoundingClientRect()
    strip.scrollTo({ left: strip.scrollLeft + (a.left + a.width / 2) - (b.left + b.width / 2), behavior: 'smooth' })
  }, [i, cue])

  const cues = useMemo(() => {
    const c = new Map<string, number>()
    for (const ep of episodes) { ep.people.forEach(p => c.set(p, (c.get(p) ?? 0) + 1)); if (ep.place) c.set(ep.place, (c.get(ep.place) ?? 0) + 1) }
    return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 9).map(([id]) => byId.get(id)!).filter(Boolean)
  }, [episodes, byId])

  let lastDay = ''
  return (
    <div className="epi" onPointerDown={e => { if (e.target === e.currentTarget) onCancel() }}>
      <div className="epi-panel">
        <header className="epi-head">
          <div>
            <div className="epi-title">
              <h2>{scope ? <>Recall <small>· {scope}</small></> : 'Recall'}</h2>
              <div className="epi-modes" role="tablist">
                <button className={mode === 'activity' ? 'on' : ''} onClick={() => onMode('activity')}>Activity</button>
                <button className={mode === 'changes' ? 'on' : ''} onClick={() => onMode('changes')}>Changes</button>
              </div>
            </div>
            <p>{mode === 'activity'
              ? <>Hold <kbd>Ctrl</kbd>, tap <kbd>Space</kbd> to step back through what you worked on. Release to go there. <kbd>Tab</kbd> switches to Changes.</>
              : <>Every creation, edit, link, undo and redo. {scope ? 'The document' : 'The graph'} is shown as it was at the selected moment. <kbd>Tab</kbd> switches to Activity, <kbd>Esc</kbd> returns to now.</>}</p>
          </div>
          <div className="epi-cues">
            <span className="muted">Remember it by</span>
            <button className={!cue ? 'on' : ''} onClick={() => onCue(null)}>Everything</button>
            {cues.map(e => <button key={e.id} className={cue === e.id ? 'on' : ''} onClick={() => onCue(cue === e.id ? null : e.id)}>{e.app === 'people' ? <Avatar who={e.id} size={20} /> : <AppIcon app={e.app} size={18} />} {e.title}</button>)}
          </div>
        </header>
        {curE && (
          <div className="epi-context">
            <AppIcon app={curE.app} size={34} />
            <div>
              <b>{curE.title}</b>
              <span>{fmt.date(cur.t)}, {fmt.partOfDay(cur.t)} at {fmt.time(cur.t)}{curEp?.place ? ` · at ${byId.get(curEp.place)?.title}` : ''}{curEp?.people.length ? ` · with ${curEp.people.map(p => who(p).short).join(', ')}` : ''}</span>
              <i>“{cur.what}”</i>
            </div>
          </div>
        )}
        <div className="epi-strip" ref={stripRef}>
          {episodes.map(ep => {
            const day = fmt.date(ep.start)
            const showDay = day !== lastDay
            lastDay = day
            return (
              <div key={ep.key} className={`epi-ep ${showDay ? 'newday' : ''}`}>
                {showDay && <div className="epi-day">{day}</div>}
                <div className="epi-ep-head">
                  <span>{fmt.partOfDay(ep.start)} · {fmt.time(ep.start)}{ep.end !== ep.start ? `–${fmt.time(ep.end)}` : ''}</span>
                  {ep.place && <em>{byId.get(ep.place)?.title}</em>}
                  <span className="epi-people">{ep.people.map(p => <Avatar key={p} who={p} size={18} />)}</span>
                </div>
                <div className="epi-cards">
                  {ep.idx.map(j => {
                    const v = visits[j]; const e = byId.get(v.id)!
                    const on = j === i
                    const pic = ENTITY_PHOTO[e.id] ?? (e.app === 'image' ? e.data.image : e.app === 'clip' ? e.data.image : e.app === 'design' ? 'render' : null)
                    return (
                      <button key={j} ref={on ? selRef : undefined} className={`epi-card ${on ? 'on' : ''} ${v.who !== persona ? 'other' : ''}`} onMouseEnter={() => onPick(j)} onClick={() => onCommit(v.id)}>
                        <div className="epi-thumb">{pic ? <Illustration name={pic} /> : <AppIcon app={e.app} size={40} />}</div>
                        {v.kind && <span className={`epi-kind k-${v.kind}`}>{CHANGE_LABEL[v.kind]}</span>}
                        <b>{e.title}</b>
                        <small>{fmt.time(v.t)} · {v.kind && v.who !== persona ? `${who(v.who).short}: ` : ''}{v.what}</small>
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
