import { memo, useState } from 'react'
import { ZoomIn20Regular, ZoomOut20Regular, Info16Regular, Heart24Regular, Share20Regular, Edit20Regular } from '@fluentui/react-icons'
import type { AppProps } from './types'
import type { ImageData } from '../data/types'
import { fmt } from '../ui'
import { Illustration } from '../ui/Illustration'

export const Photos = memo(function Photos({ entity, host }: AppProps) {
  const d = entity.data as ImageData
  const [zoom, setZoom] = useState(1)
  const [info, setInfo] = useState(true)
  const strip = host.entities.filter(e => e.app === 'image')
  return (
    <div className="app photos">
      <header className="ph-bar"><b>{entity.title}</b><span className="grow" />
        <button onClick={() => setZoom(z => Math.min(3, z + 0.25))}><ZoomIn20Regular /></button><button onClick={() => setZoom(z => Math.max(1, z - 0.25))}><ZoomOut20Regular /></button>
        <button><Edit20Regular /></button><button><Heart24Regular /></button><button><Share20Regular /></button><button className={info ? 'on' : ''} onClick={() => setInfo(i => !i)}><Info16Regular /></button>
      </header>
      <div className="ph-stage">
        <div className="ph-img" style={{ transform: `scale(${zoom})` }}><Illustration name={d.image} /></div>
        {info && <aside className="ph-info"><h4>Info</h4>{d.taken && <p><b>Taken</b>{fmt.date(d.taken)} · {fmt.time(d.taken)}</p>}{d.size && <p><b>Size</b>{d.size}</p>}{d.camera && <p><b>Camera</b>{d.camera}</p>}{d.caption && <p className="cap">{d.caption}</p>}</aside>}
      </div>
      <footer className="ph-strip">{strip.map(e => <button key={e.id} className={e.id === entity.id ? 'on' : ''} onClick={() => e.id !== entity.id && host.open(e.id, entity.id, 'episode')}><Illustration name={e.data.image} /></button>)}</footer>
    </div>
  )
})
