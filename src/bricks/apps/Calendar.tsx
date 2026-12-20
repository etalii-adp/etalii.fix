import { ENTITY_PHOTO } from '../ui/photos'
import { Illustration } from '../ui/Illustration'
import { memo } from 'react'
import { ChevronDown16Regular, Video20Regular, Location24Regular, Add20Regular } from '@fluentui/react-icons'
import type { AppProps } from './types'
import type { EventData } from '../data/types'
import { Avatar, fmt } from '../ui'

const DAYS = [14, 15, 16, 17, 18, 19, 20]
const START = 8, END = 23, ROW = 34
const COLORS: Record<string, string> = { teal: '#1aa89a', violet: '#7a5cf0', blue: '#2f7de1', coral: '#e8664a', amber: '#e0a020', pink: '#d4508e' }

export const Calendar = memo(function Calendar({ entity, host }: AppProps) {
  const ev = entity.data as EventData
  const events = host.entities.filter(e => e.app === 'calendar')
  const hours = Array.from({ length: END - START }, (_, i) => START + i)
  return (
    <div className="app calendar">
      <header className="cal-top">
        <button className="cal-new"><Add20Regular /> New event</button>
        <button>Today</button><b>December 2026</b><span className="muted">Week 51</span><span className="grow" /><button>Week <ChevronDown16Regular /></button>
      </header>
      <div className="cal-wrap">
        <aside className="cal-side">
          <div className="cal-mini">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <i key={i}>{d}</i>)}
            {Array.from({ length: 35 }, (_, i) => i - 0).map(i => { const d = i + 1; return <span key={i} className={`${d >= 14 && d <= 20 ? 'wk' : ''} ${d === 18 ? 'today' : ''}`}>{d <= 31 ? d : ''}</span> })}
          </div>
          <div className="cal-detail">
            {ENTITY_PHOTO[entity.id] && <div className="cal-photo"><Illustration name={ENTITY_PHOTO[entity.id]} /></div>}
            <span className="dot" style={{ background: COLORS[ev.color ?? 'blue'] }} />
            <h3>{entity.title}</h3>
            <p>{fmt.date(ev.start)} · {fmt.time(ev.start)} – {fmt.time(ev.end)}</p>
            {ev.location && <p className="row">{ev.online ? <Video20Regular /> : <Location24Regular />} {ev.location}</p>}
            {ev.notes && <p className="muted">{ev.notes}</p>}
            {entity.people && <div className="cal-people">{entity.people.map(p => <button key={p} onClick={() => host.open(p, entity.id, 'person')}><Avatar who={p} size={26} /></button>)}</div>}
            {ev.online && <button className="primary">Join</button>}
          </div>
        </aside>
        <div className="cal-grid">
          <div className="cal-head"><span />{DAYS.map(d => <span key={d} className={d === 18 ? 'today' : ''}><small>{fmt.day(`2026-12-${d}T12:00`)}</small><b>{d}</b></span>)}</div>
          <div className="cal-body" style={{ height: hours.length * ROW }}>
            <div className="cal-hours">{hours.map(h => <span key={h} style={{ height: ROW }}>{String(h).padStart(2, '0')}:00</span>)}</div>
            {DAYS.map((d, di) => (
              <div key={d} className="cal-col" style={{ left: `calc(56px + ${di} * (100% - 56px) / 7)` }}>
                {hours.map(h => <i key={h} style={{ height: ROW }} />)}
                {events.filter(e => +e.data.start.slice(8, 10) === d).map(e => {
                  const s = e.data.start, en = e.data.end
                  const top = (+s.slice(11, 13) - START + +s.slice(14, 16) / 60) * ROW
                  const h = Math.max(ROW * 0.8, ((+new Date(en) - +new Date(s)) / 3600000) * ROW)
                  const c = COLORS[e.data.color ?? 'blue']
                  return (
                    <button key={e.id} className={`cal-ev ${e.id === entity.id ? 'on' : ''}`} style={{ top, height: h, background: `${c}22`, borderColor: c, color: c }} onClick={() => e.id !== entity.id && host.open(e.id, entity.id, 'episode')}>
                      <b>{e.title}</b><small>{fmt.time(s)} · {e.data.location}</small>
                    </button>
                  )
                })}
                {d === 18 && <div className="cal-now" style={{ top: (16 - START + 20 / 60) * ROW }} />}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
})
