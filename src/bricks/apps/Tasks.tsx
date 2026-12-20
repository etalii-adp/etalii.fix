import { memo, useState } from 'react'
import { Star20Regular, Star20Filled, Home20Regular, CalendarLtr24Regular, Add20Regular, CheckmarkCircle24Filled, Circle24Regular, Sparkle20Regular } from '@fluentui/react-icons'
import type { AppProps } from './types'
import type { TaskData } from '../data/types'
import { fmt } from '../ui'

export const Tasks = memo(function Tasks({ entity, host }: AppProps) {
  const tasks = host.entities.filter(e => e.app === 'tasks')
  const lists = [...new Set(tasks.map(t => t.data.list as string))]
  const sel = entity.data as TaskData
  const [done, setDone] = useState<Record<string, boolean>>(() => Object.fromEntries(tasks.map(t => [t.id, !!t.data.done])))
  const [steps, setSteps] = useState(sel.steps ?? [])
  return (
    <div className="app tasks">
      <nav className="td-side">
        <div className="td-nav"><Sparkle20Regular /> My Day</div>
        <div className="td-nav"><Star20Regular /> Important</div>
        <div className="td-nav"><CalendarLtr24Regular /> Planned</div>
        <div className="td-nav"><Home20Regular /> Tasks</div>
        <hr />
        {lists.map(l => <div key={l} className={`td-nav ${l === sel.list ? 'on' : ''}`}>≡ {l}<b>{tasks.filter(t => t.data.list === l && !done[t.id]).length}</b></div>)}
      </nav>
      <section className="td-main">
        <h2>{sel.list}</h2>
        <div className="td-add"><Add20Regular /> Add a task</div>
        {tasks.filter(t => t.data.list === sel.list).map(t => (
          <div key={t.id} className={`td-item ${t.id === entity.id ? 'on' : ''} ${done[t.id] ? 'done' : ''}`} onClick={() => t.id !== entity.id && host.open(t.id, entity.id, 'episode')}>
            <button className="td-check" onClick={e => { e.stopPropagation(); setDone(d => ({ ...d, [t.id]: !d[t.id] })) }}>{done[t.id] ? <CheckmarkCircle24Filled /> : <Circle24Regular />}</button>
            <div><span>{t.title}</span>{t.data.due && <small>{t.data.list} · Due {fmt.dayTime(t.data.due)}</small>}</div>
            {t.data.important ? <Star20Filled className="star" /> : <Star20Regular className="star off" />}
          </div>
        ))}
      </section>
      <aside className="td-detail">
        <div className={`td-item big ${done[entity.id] ? 'done' : ''}`}>
          <button className="td-check" onClick={() => setDone(d => ({ ...d, [entity.id]: !d[entity.id] }))}>{done[entity.id] ? <CheckmarkCircle24Filled /> : <Circle24Regular />}</button>
          <b>{entity.title}</b>
        </div>
        {steps.map((s, i) => <label key={i} className="td-step"><input type="checkbox" checked={s.done} onChange={() => setSteps(st => st.map((x, j) => j === i ? { ...x, done: !x.done } : x))} /> {s.text}</label>)}
        <div className="td-field"><CalendarLtr24Regular /> {sel.due ? `Due ${fmt.date(sel.due)}, ${fmt.time(sel.due)}` : 'Add due date'}</div>
        <textarea className="td-note" defaultValue={sel.note ?? ''} placeholder="Add note" />
        {(entity.links ?? []).map(l => { const t = host.entities.find(e => e.id === l.to); return t && <button key={l.to} className="td-link" onClick={() => host.open(t.id, entity.id, l.reason)}>↗ {t.title}</button> })}
      </aside>
    </div>
  )
})
