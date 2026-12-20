import { memo } from 'react'
import { LockClosed16Regular, ArrowClockwise20Regular, Star20Regular, MoreHorizontal20Regular, Branch20Regular } from '@fluentui/react-icons'
import type { AppProps } from './types'
import type { PageData } from '../data/types'
import { Illustration } from '../ui/Illustration'

/**
 * A web page. There are no tabs: following a link asks the shell to open the
 * target as a new page next to this one, so browsing grows the graph.
 */
export const Browser = memo(function Browser({ entity, host }: AppProps) {
  const p = entity.data as PageData
  const go = (to?: string) => to && host.open(to, entity.id, 'navigated')
  const back = (entity.links ?? []).find(l => l.reason === 'navigated')
  return (
    <div className="app browser" style={{ ['--site' as any]: p.hue }}>
      <header className="br-bar">
        <span className="br-dots"><i /><i /><i /></span>
        <button title="Reload"><ArrowClockwise20Regular /></button>
        <div className="br-url"><LockClosed16Regular /> <span>{p.url.replace('https://', '')}</span></div>
        <button title="Bookmark"><Star20Regular /></button><button><MoreHorizontal20Regular /></button>
      </header>
      <div className="br-page">
        <div className="br-site"><span className="br-logo">{p.site[0]}</span><b>{p.site}</b><nav><span>Home</span><span>Topics</span><span>About</span></nav></div>
        <article>
          {p.blocks.map((b, i) => {
            switch (b.type) {
              case 'h1': return <h1 key={i}>{b.text}</h1>
              case 'h2': return <h2 key={i}>{b.text}</h2>
              case 'p': return <p key={i}>{b.text}</p>
              case 'note': return <p key={i} className="br-note">{b.text}</p>
              case 'hero': return <div key={i} className="br-hero"><Illustration name={b.image!} /><h1>{b.text}</h1></div>
              case 'link': return <a key={i} className="br-link" onClick={() => go(b.to)}>{b.text} <Branch20Regular /></a>
              case 'table': return <table key={i}><tbody>{b.rows!.map((r, j) => <tr key={j}>{r.map((c, k) => j ? <td key={k}>{c}</td> : <th key={k}>{c}</th>)}</tr>)}</tbody></table>
              case 'cards': return <div key={i} className="br-cards">{b.cards!.map(c => <a key={c.title} className={c.to ? 'live' : ''} onClick={() => go(c.to)}><b>{c.title}</b><span>{c.text}</span>{c.to && <small>Opens as a new page on your canvas →</small>}</a>)}</div>
            }
          })}
        </article>
        {back && <footer className="br-foot">You came here from another page. Its link stays visible on the canvas.</footer>}
      </div>
    </div>
  )
})
