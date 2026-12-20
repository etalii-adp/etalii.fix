import { memo, useState } from 'react'
import {
  TextBold20Regular, TextItalic20Regular, TextUnderline20Regular, ArrowUndo20Regular, ArrowRedo20Regular,
  ClipboardPaste20Regular, Cut20Regular, Copy20Regular, TextFont20Regular, Table20Regular, Image24Regular, Comment16Regular, Share20Regular,
} from '@fluentui/react-icons'
import type { AppProps } from './types'
import type { DocBlock, DocData } from '../data/types'
import { Avatar, fmt, who } from '../ui'
import { Illustration } from '../ui/Illustration'

const TABS = ['File', 'Home', 'Insert', 'Layout', 'References', 'Review', 'View']

export const latest = (b: DocBlock) => b.revisions[b.revisions.length - 1]

export const Editor = memo(function Editor({ entity, host }: AppProps) {
  const doc = entity.data as DocData
  const [tab, setTab] = useState('Home')
  const shared = entity.visibleTo.length > 1
  const other = host.persona === 'sander' ? 'noor' : 'sander'
  return (
    <div className="app editor">
      <div className="ed-ribbon">
        <div className="ed-tabs">
          {TABS.map(t => <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}
          <span className="grow" />
          {shared && <span className="ed-collab"><Avatar who={other} size={22} status="available" /> {who(other).short} is here</span>}
          <button className="ed-share"><Share20Regular /> Share</button>
        </div>
        <div className="ed-tools">
          <div className="grp"><button title="Paste"><ClipboardPaste20Regular /></button><button><Cut20Regular /></button><button><Copy20Regular /></button><small>Clipboard</small></div>
          <div className="grp"><select defaultValue="Rivermark Sans"><option>Rivermark Sans</option><option>Fraunces</option></select><select defaultValue="11"><option>11</option><option>14</option></select>
            <button><TextBold20Regular /></button><button><TextItalic20Regular /></button><button><TextUnderline20Regular /></button><button><TextFont20Regular /></button><small>Font</small></div>
          <div className="grp styles">{['Normal', 'Heading 1', 'Heading 2', 'Quote'].map(s => <span key={s} className={`sty sty-${s.replace(' ', '').toLowerCase()}`}>{s}</span>)}<small>Styles</small></div>
          <div className="grp"><button><Table20Regular /></button><button><Image24Regular /></button><button><Comment16Regular /></button><small>Insert</small></div>
          <div className="grp"><button><ArrowUndo20Regular /></button><button><ArrowRedo20Regular /></button><small>History</small></div>
        </div>
      </div>
      <div className="ed-body">
        <div className="ed-page" data-editable-doc={entity.id}>
          {doc.blocks.map(b => <Block key={b.id} b={b} />)}
        </div>
        <aside className="ed-margin">
          {doc.blocks.filter(b => b.comment).map(b => (
            <div key={b.id} className="ed-comment">
              <header><Avatar who={b.comment!.by} size={22} /> <b>{who(b.comment!.by).name}</b> <time>{fmt.dayTime(b.comment!.t)}</time></header>
              <p>{b.comment!.text}</p>
            </div>
          ))}
        </aside>
      </div>
      <footer className="ed-status"><span>Page 1 of 1</span><span>{doc.words ?? 300} words</span><span>English (UK)</span><span className="grow" /><span>Edited {fmt.dayTime(latest(doc.blocks[doc.blocks.length - 1]).t)}</span></footer>
    </div>
  )
})

function Block({ b }: { b: DocBlock }) {
  const r = latest(b)
  if (b.type === 'image') return <figure className="ed-fig"><Illustration name={b.image!} /><figcaption>{r.text}</figcaption></figure>
  if (b.type === 'list') return <ul contentEditable suppressContentEditableWarning className="ed-list">{r.text.split('\n').map((l, i) => <li key={i}>{l}</li>)}</ul>
  const Tag = (b.type === 'quote' ? 'blockquote' : b.type) as 'p'
  return <Tag contentEditable suppressContentEditableWarning className={`ed-${b.type}${b.source?.startsWith('cl-') ? ' pasted' : ''}`}>{r.text}</Tag>
}
