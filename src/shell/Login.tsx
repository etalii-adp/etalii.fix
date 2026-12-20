import { useEffect, useRef, useState } from 'react'
import { ArrowRight20Regular, FullScreenMaximize20Regular, ChevronDown16Regular, Checkmark16Regular } from '@fluentui/react-icons'
import type { PersonaId } from '../bricks/data/types'
import { personas } from '../bricks/data/world'
import { Avatar } from '../bricks/ui'
import { VARIANTS } from '../variants'
import { ContourField } from './ContourField'
import './login.css'

export function Login({ variant, setVariant, onEnter }: { variant: string; setVariant: (v: string) => void; onEnter: (p: PersonaId) => void }) {
  const [pick, setPick] = useState<PersonaId | null>(null)
  const [leaving, setLeaving] = useState(false)
  const [picker, setPicker] = useState(false)
  const [pw, setPw] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const v = VARIANTS.find(x => x.id === variant) ?? VARIANTS[0]

  useEffect(() => { if (pick) { setPw(''); let i = 0; const h = setInterval(() => { i++; setPw('•'.repeat(i)); if (i >= 8) clearInterval(h) }, 45); setTimeout(() => input.current?.focus(), 50); return () => clearInterval(h) } }, [pick])

  const enter = () => {
    if (!pick) return
    document.documentElement.requestFullscreen?.().catch(() => {})
    setLeaving(true)
    setTimeout(() => onEnter(pick), 900)
  }

  const me = pick ? personas.find(p => p.id === pick)! : null
  return (
    <div className={`login ${leaving ? 'leaving' : ''} ${pick ? 'picked' : ''}`} style={{ ['--h' as any]: me ? me.hue : v.hue }}>
      <ContourField hue={me ? me.hue : v.hue} />
      <div className="login-glow" />

      <header className="login-head">
        <div className="wordmark"><b>etalii</b><span>/</span>fix</div>
        <div className="login-tools">
          <div className="variant">
            <button onClick={() => setPicker(x => !x)}><span className="vdot" />{v.name}<ChevronDown16Regular /></button>
            {picker && (
              <div className="vpop">
                <h6>OS variant</h6>
                {VARIANTS.map(x => (
                  <button key={x.id} className={x.id === variant ? 'on' : ''} onClick={() => { setVariant(x.id); setPicker(false) }}>
                    <span><b>{x.name}</b><small>{x.tagline}</small><em>{x.description}</em></span>
                    {x.id === variant && <Checkmark16Regular />}
                  </button>
                ))}
                <p>Variants share the same apps and data, so they can be compared side by side.</p>
              </div>
            )}
          </div>
          <button className="icon" title="Full screen" onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}><FullScreenMaximize20Regular /></button>
        </div>
      </header>

      <section className="login-time">
        <Clock />
        <p className="lead">A shared world, two lives. An architect and an artist work on the same Amsterdam pavilion.</p>
      </section>

      <aside className="login-panel">
        <h6>Sign in</h6>
        {personas.map(p => (
          <div key={p.id} className={`prow ${pick === p.id ? 'on' : ''} ${pick && pick !== p.id ? 'off' : ''}`} style={{ ['--ph' as any]: p.hue }} onClick={() => setPick(p.id)}>
            <div className="prow-main">
              <Avatar who={p.id} size={52} />
              <div className="prow-text"><b>{p.name}</b><span>{p.role} · {p.org}</span></div>
              <ArrowRight20Regular className="prow-go" />
            </div>
            {pick === p.id && (
              <div className="prow-more" onClick={e => e.stopPropagation()}>
                <p>{p.bio}</p>
                <form className="pw" onSubmit={e => { e.preventDefault(); enter() }}>
                  <input ref={input} value={pw} onChange={e => setPw(e.target.value)} type="text" aria-label="Password" />
                  <button type="submit">Enter <ArrowRight20Regular /></button>
                </form>
              </div>
            )}
          </div>
        ))}
      </aside>

      <footer className="login-foot"><span>Week 51</span><span>14 – 20 December 2026</span><span>Amsterdam</span></footer>
    </div>
  )
}

function Clock() {
  return (
    <div className="clock">
      <b>16<i>:</i>20</b>
      <span>Friday, 18 December</span>
    </div>
  )
}
