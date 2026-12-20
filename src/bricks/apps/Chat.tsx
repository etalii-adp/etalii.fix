import { memo, useState } from 'react'
import { Send20Regular, Attach20Regular, Emoji20Regular, Video20Regular, Call20Regular, People20Regular, Chat24Regular, CalendarLtr24Regular, MoreHorizontal20Regular } from '@fluentui/react-icons'
import type { AppProps } from './types'
import type { ChatData, ChatMessage } from '../data/types'
import { Avatar, fmt, who, entityById } from '../ui'
import { Illustration } from '../ui/Illustration'

export const Chat = memo(function Chat({ entity, host }: AppProps) {
  const c = entity.data as ChatData
  const chats = host.entities.filter(e => e.app === 'chat')
  const [msgs, setMsgs] = useState<ChatMessage[]>(c.messages)
  const [text, setText] = useState('')
  const send = () => { if (!text.trim()) return; setMsgs(m => [...m, { by: host.persona, t: '2026-12-18T16:21', text }]); setText('') }
  let lastDay = ''
  return (
    <div className="app chat">
      <nav className="ch-rail"><span className="on"><Chat24Regular /></span><span><People20Regular /></span><span><CalendarLtr24Regular /></span><span><MoreHorizontal20Regular /></span></nav>
      <aside className="ch-list">
        <h3>Chat</h3>
        {chats.map(e => {
          const last = e.data.messages[e.data.messages.length - 1]
          const other = e.data.kind === 'dm' ? e.data.members.find((m: string) => who(m).name !== who(host.persona).name) : null
          return (
            <button key={e.id} className={e.id === entity.id ? 'on' : ''} onClick={() => e.id !== entity.id && host.open(e.id, entity.id, 'episode')}>
              {other ? <Avatar who={other} size={32} status="available" /> : <span className="ch-chan">#</span>}
              <div><b>{e.title}</b><small>{who(last.by).short}: {last.text.slice(0, 34)}</small></div>
            </button>
          )
        })}
      </aside>
      <section className="ch-main">
        <header>
          {c.kind === 'channel' ? <span className="ch-chan big">#</span> : <Avatar who={c.members[1]} size={32} />}
          <div><b>{entity.title}</b><small>{c.topic ?? 'Chat'}</small></div>
          <span className="grow" />
          <span className="ch-members">{c.members.map(m => <Avatar key={m} who={m} size={24} />)}</span>
          <button><Video20Regular /></button><button><Call20Regular /></button>
        </header>
        <div className="ch-msgs">
          {msgs.map((m, i) => {
            const day = fmt.date(m.t)
            const sep = day !== lastDay ? (lastDay = day) : null
            const mine = who(m.by).name === who(host.persona).name
            const att = m.attach ? entityById(m.attach) : null
            return (
              <div key={i}>
                {sep && <div className="ch-day"><span>{sep}</span></div>}
                <div className={`ch-msg ${mine ? 'mine' : ''}`}>
                  {!mine && <Avatar who={m.by} size={30} />}
                  <div className="bubble">
                    <header><b>{who(m.by).short}</b><time>{fmt.time(m.t)}</time></header>
                    <p>{m.text}</p>
                    {att && <button className="ch-att" onClick={() => host.open(att.id, entity.id, 'attachment')}>{att.data?.image ? <Illustration name={att.data.image} /> : null}<span>{att.title}</span></button>}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        <div className="ch-compose">
          <input placeholder="Type a message" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} />
          <button><Emoji20Regular /></button><button><Attach20Regular /></button><button className="send" onClick={send}><Send20Regular /></button>
        </div>
      </section>
    </div>
  )
})
