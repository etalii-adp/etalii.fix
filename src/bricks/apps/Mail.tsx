import { memo, useState } from 'react'
import { MailInbox20Regular, Send20Regular, Folder20Regular, Archive20Regular, Delete20Regular, Flag20Regular, ArrowReply20Regular, Attach20Regular, Search20Regular, Star20Regular } from '@fluentui/react-icons'
import type { AppProps } from './types'
import type { MailData } from '../data/types'
import { Avatar, fmt, who } from '../ui'

export const Mail = memo(function Mail({ entity, host }: AppProps) {
  const m = entity.data as MailData
  const mails = host.entities.filter(e => e.app === 'mail').sort((a, b) => b.data.date.localeCompare(a.data.date))
  const [reply, setReply] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  return (
    <div className="app mail">
      <nav className="ml-folders">
        <button className="ml-new">New mail</button>
        {[['Inbox', <MailInbox20Regular />, mails.length], ['Sent', <Send20Regular />], ['Drafts', <Folder20Regular />, 1], ['Archive', <Archive20Regular />], ['Deleted', <Delete20Regular />]].map(([n, ic, c]: any) => (
          <div key={n} className={`ml-folder ${n === 'Inbox' ? 'on' : ''}`}>{ic}<span>{n}</span>{c ? <b>{c}</b> : null}</div>
        ))}
      </nav>
      <section className="ml-list">
        <div className="ml-search"><Search20Regular /> Search mail</div>
        <div className="ml-tabs"><span className="on">Focused</span><span>Other</span></div>
        {mails.map(e => {
          const d = e.data as MailData
          return (
            <button key={e.id} className={`ml-item ${e.id === entity.id ? 'on' : ''}`} onClick={() => e.id !== entity.id && host.open(e.id, entity.id, 'episode')}>
              <Avatar who={d.from} size={30} />
              <div><b>{who(d.from).name}</b><span>{d.subject}</span><small>{d.body[1]?.slice(0, 70)}…</small></div>
              <time>{fmt.dayTime(d.date)}</time>
            </button>
          )
        })}
      </section>
      <article className="ml-read">
        <h2>{m.subject}</h2>
        <header>
          <Avatar who={m.from} size={40} />
          <div><b>{who(m.from).name}</b><small>To: {m.to.map(t => who(t).name).join(', ')}{m.cc ? ` · Cc: ${m.cc.map(t => who(t).name).join(', ')}` : ''}</small></div>
          <time>{fmt.date(m.date)} {fmt.time(m.date)}</time>
          <span className="ml-acts"><button onClick={() => setReply('')}><ArrowReply20Regular /> Reply</button><button><Flag20Regular /></button><button><Star20Regular /></button></span>
        </header>
        {m.attachments && <div className="ml-att">{m.attachments.map(a => <span key={a}><Attach20Regular /> {a}</span>)}</div>}
        <div className="ml-body">{m.body.map((p, i) => <p key={i}>{p.split('\n').map((l, j) => <span key={j}>{l}<br /></span>)}</p>)}</div>
        {reply !== null && !sent && (
          <div className="ml-compose">
            <div className="ml-to">To: <span className="chip">{who(m.from).name}</span></div>
            <textarea autoFocus placeholder="Write a reply… (paste works: clips are linked)" value={reply} onChange={e => setReply(e.target.value)} />
            <div className="ml-compose-acts"><button className="primary" onClick={() => setSent(true)}><Send20Regular /> Send</button><button onClick={() => setReply(null)}>Discard</button></div>
          </div>
        )}
        {sent && <div className="ml-sent">✓ Reply sent (not really: this is a mockup)</div>}
      </article>
    </div>
  )
})
