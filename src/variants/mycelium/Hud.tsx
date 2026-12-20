import { useState } from 'react'
import { History20Regular, Keyboard20Regular, SignOut20Regular, FullScreenMaximize20Regular, Settings20Regular } from '@fluentui/react-icons'
import type { BgMode } from './WaveGrid'
import type { PersonaId } from '../../bricks/data/types'
import { personaById } from '../../bricks/data/world'
import { Avatar, fmt } from '../../bricks/ui'
import type { Lens } from './layout'

const LEVELS = ['Areas', 'Clusters', 'Items', 'Apps', 'Elements']
const LENSES: [Lens, string][] = [['areas', 'Life areas'], ['people', 'People'], ['places', 'Places'], ['time', 'Time']]

interface Props {
  persona: PersonaId; level: string; lens: Lens; setLens: (l: Lens) => void; k: number; now: string
  onLevel: (l: string) => void; onRecall: () => void; bg: BgMode; setBg: (m: BgMode) => void; onHelp: () => void; onLogout: () => void; help: boolean; openCount: number
}

export function Hud({ persona, level, lens, setLens, now, onLevel, onRecall, bg, setBg, onHelp, onLogout, help }: Props) {
  const me = personaById(persona)
  const [menu, setMenu] = useState(false)
  const [settings, setSettings] = useState(false)
  return (
    <>
      <div className="hud-me" onClick={() => setMenu(m => !m)}>
        <Avatar who={persona} size={34} status="available" />
        <div><b>{me.name}</b><small>{fmt.date(now)} · {fmt.time(now)}</small></div>
        {menu && (
          <div className="hud-menu" onClick={e => e.stopPropagation()}>
            <button onClick={() => { document.documentElement.requestFullscreen?.().catch(() => {}); setMenu(false) }}><FullScreenMaximize20Regular /> Full screen</button>
            <button onClick={onLogout}><SignOut20Regular /> Lock / switch person</button>
          </div>
        )}
      </div>

      <div className="hud-lens">
        <span>Arrange by</span>
        {LENSES.map(([l, n]) => <button key={l} className={lens === l ? 'on' : ''} onClick={() => setLens(l)}>{n}</button>)}
      </div>

      <nav className="hud-ladder">
        {LEVELS.map(l => <button key={l} className={level === l ? 'on' : ''} onClick={() => onLevel(l)}><i />{l}</button>)}
        <hr />
        <button className={level === 'Recall' ? 'on recall' : 'recall'} onClick={onRecall}><History20Regular /> Recall</button>
        <button className={settings ? 'on' : ''} onClick={() => setSettings(s => !s)}><Settings20Regular /> Settings</button>
      </nav>
      {settings && (
        <div className="hud-settings" onPointerDown={e => e.stopPropagation()}>
          <h6>Settings</h6>
          <label>Background</label>
          <div className="seg">
            <button className={bg === 'grid' ? 'on' : ''} onClick={() => setBg('grid')}><span className="sw sw-grid" />Wave grid</button>
            <button className={bg === 'voronoi' ? 'on' : ''} onClick={() => setBg('voronoi')}><span className="sw sw-vor" />Voronoi</button>
          </div>
          <p>{bg === 'voronoi' ? 'Each item owns the patch of canvas closest to it. The cells follow the items as they move.' : 'A faint grid drifting on slow waves.'}</p>
        </div>
      )}

      <div className="hud-hint" onClick={onHelp}>
        <Keyboard20Regular />
        <span><kbd>Ctrl</kbd>+<kbd>Space</kbd> recall</span>
        <span><kbd>Alt</kbd>+<kbd>←</kbd>/<kbd>→</kbd> trail</span>
        <span><kbd>?</kbd> all keys</span>
      </div>

      {help && (
        <div className="hud-help" onClick={onHelp}>
          <div onClick={e => e.stopPropagation()}>
            <h3>Moving through your work</h3>
            <dl>
              <dt>Scroll</dt><dd>Zoom: life areas → clusters → things → apps → elements</dd>
              <dt>Drag the canvas</dt><dd>Pan</dd>
              <dt>Click / double-click a blob</dt><dd>Select and show its associations / open it</dd>
              <dt>Drag a blob</dt><dd>Move it (it stays pinned). Drop it on another blob to link them</dd>
              <dt>Click a line</dt><dd>Travel along the association</dd>
              <dt>Right-click a line</dt><dd>Remove an association you don’t want</dd>
              <dt><kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>Arrows</kbd></dt><dd>Follow the association in that direction</dd>
              <dt><kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>→</kbd></dt><dd>Back / forward along your trail (mouse buttons too)</dd>
              <dt><kbd>Ctrl</kbd>+<kbd>Space</kbd></dt><dd>Recall: hold Ctrl, tap Space to step back through what you worked on</dd>
              <dt><kbd>Ctrl</kbd>+<kbd>C</kbd> / <kbd>V</kbd></dt><dd>Copied text becomes a clip on the canvas, linked to where it came from and went</dd>
              <dt><kbd>L</kbd></dt><dd>Change what pulls things together: life areas, people, places, time</dd>
              <dt><kbd>Ctrl</kbd>+<kbd>0</kbd> · <kbd>Esc</kbd></dt><dd>See everything · step out</dd>
            </dl>
          </div>
        </div>
      )}
    </>
  )
}
