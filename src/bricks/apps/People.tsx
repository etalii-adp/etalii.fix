import { memo, useState } from 'react'
import { Mail24Regular, Chat24Regular, Call20Regular, Video20Regular, Location24Regular, Organization20Regular } from '@fluentui/react-icons'
import type { AppProps } from './types'
import type { PersonData } from '../data/types'
import { AppIcon, Avatar, fmt } from '../ui'

export const People = memo(function People({ entity, host }: AppProps) {
  const p = entity.data as PersonData
  const [tab, setTab] = useState('Overview')
  const related = host.related(entity.id).filter(e => e.app !== 'people')
  const recent = related.filter(e => e.touches?.length).sort((a, b) => b.touches!.at(-1)!.t.localeCompare(a.touches!.at(-1)!.t))
  return (
    <div className="app people">
      <header className="pp-head" style={{ ['--h' as any]: p.hue }}>
        <Avatar who={entity.id} size={92} status={p.status} />
        <div>
          <h2>{entity.title}</h2>
          <p>{p.role} · {p.org}</p>
          {p.location && <p className="muted"><Location24Regular /> {p.location}</p>}
          <div className="pp-acts"><button><Chat24Regular /> Chat</button><button><Mail24Regular /> Email</button><button><Call20Regular /> Call</button><button><Video20Regular /> Video</button></div>
        </div>
      </header>
      <nav className="pp-tabs">{['Overview', 'Shared with you', 'Organisation'].map(t => <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</nav>
      <div className="pp-body">
        {tab === 'Overview' && <>
          <section className="pp-card"><h4>Contact</h4><p><Mail24Regular /> {p.email || '—'}</p>{p.phone && <p><Call20Regular /> {p.phone}</p>}{p.note && <p className="pp-note">“{p.note}”</p>}</section>
          <section className="pp-card"><h4>Together this week</h4>
            {recent.slice(0, 6).map(e => <button key={e.id} className="pp-row" onClick={() => host.open(e.id, entity.id, 'person')}><AppIcon app={e.app} size={24} /><span>{e.title}</span><time>{fmt.dayTime(e.touches!.at(-1)!.t)}</time></button>)}
            {!recent.length && <p className="muted">Nothing yet.</p>}
          </section>
        </>}
        {tab === 'Shared with you' && <section className="pp-card wide">{related.map(e => <button key={e.id} className="pp-row" onClick={() => host.open(e.id, entity.id, 'person')}><AppIcon app={e.app} size={24} /><span>{e.title}</span><small>{e.subtitle}</small></button>)}</section>}
        {tab === 'Organisation' && <section className="pp-card wide org"><Organization20Regular /><div className="org-box">{p.org}</div><div className="org-line" /><div className="org-box me"><Avatar who={entity.id} size={28} /> {entity.title}<small>{p.role}</small></div></section>}
      </div>
    </div>
  )
})
