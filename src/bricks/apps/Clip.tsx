import { memo } from 'react'
import { Clipboard24Regular, Copy20Regular } from '@fluentui/react-icons'
import type { AppProps } from './types'
import type { ClipData } from '../data/types'
import { AppIcon } from '../ui'
import { Illustration } from '../ui/Illustration'

/** A clipboard item, visible as part of the graph instead of hidden in the OS. */
export const Clip = memo(function Clip({ entity, host }: AppProps) {
  const c = entity.data as ClipData
  const from = host.entities.find(e => e.id === c.from)
  const into = c.into.map(id => host.entities.find(e => e.id === id)).filter(Boolean)
  return (
    <div className="app clip">
      <header><Clipboard24Regular /> <b>Clipboard item</b><span className="grow" /><small>{entity.subtitle}</small></header>
      <div className="cl-content">{c.image ? <Illustration name={c.image} /> : <blockquote>{c.text}</blockquote>}</div>
      <div className="cl-flow">
        {from && <button onClick={() => host.open(from.id, entity.id, 'copied')}><small>Copied from</small><AppIcon app={from.app} size={22} /> {from.title}</button>}
        <span className="cl-arrow">→</span>
        <div>{into.map(t => <button key={t!.id} onClick={() => host.open(t!.id, entity.id, 'pasted')}><small>Pasted into</small><AppIcon app={t!.app} size={22} /> {t!.title}</button>)}{!into.length && <small className="muted">Not pasted yet. Press Ctrl+V in any document.</small>}</div>
      </div>
      <footer><button onClick={() => navigator.clipboard?.writeText(c.text ?? '')}><Copy20Regular /> Copy again</button></footer>
    </div>
  )
})
