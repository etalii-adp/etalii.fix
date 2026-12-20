import { useEffect, useRef, useState } from 'react'
import { ArrowRight20Regular, FullScreenMaximize20Regular, ChevronDown16Regular, Checkmark16Regular } from '@fluentui/react-icons'
import type { PersonaId } from '../bricks/data/types'
import { personas } from '../bricks/data/world'
import { Avatar } from '../bricks/ui'
import { VARIANTS } from '../variants'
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

  return (
    <div className={`login ${leaving ? 'leaving' : ''} ${pick ? 'picked' : ''}`} style={{ ['--h' as any]: pick ? personas.find(p => p.id === pick)!.hue : v.hue }}>
      <svg className="login-goo" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
        <defs>
          <filter id="lgoo"><feGaussianBlur in="SourceGraphic" stdDeviation="28" result="b" /><feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 30 -12" /></filter>
          <radialGradient id="lg1"><stop offset="0" stopColor="#7af0cf" /><stop offset="1" stopColor="#22a089" /></radialGradient>
          <radialGradient id="lg2"><stop offset="0" stopColor="#b9a2ff" /><stop offset="1" stopColor="#6b4bdc" /></radialGradient>
          <radialGradient id="lg3"><stop offset="0" stopColor="#ffb59a" /><stop offset="1" stopColor="#e2603f" /></radialGradient>
        </defs>
        <g filter="url(#lgoo)" opacity=".42">
          {[[300, 300, 150, 1, 0], [520, 380, 110, 1, 1], [420, 600, 90, 1, 2], [1200, 320, 140, 2, 3], [1080, 520, 100, 2, 4], [1320, 640, 120, 3, 5], [800, 820, 80, 3, 6], [760, 180, 70, 2, 7], [180, 760, 110, 3, 8]].map(([x, y, r, g, i]) => (
            <circle key={i} cx={x} cy={y} r={r} fill={`url(#lg${g})`} className={`drift d${i % 5}`} />
          ))}
        </g>
        <g className="login-lines" stroke="white" strokeOpacity=".16" fill="none">
          <path d="M300 300 Q 760 100 1200 320" /><path d="M520 380 Q 800 520 1080 520" /><path d="M420 600 Q 600 860 800 820" /><path d="M1320 640 Q 1060 900 800 820" />
        </g>
      </svg>

      <header className="login-head">
        <div className="wordmark">etalii<span>·</span><em>fix</em></div>
        <Clock />
      </header>

      <main className="login-main">
        <h1>Who is picking up their week?</h1>
        <p className="lead">A shared world, two lives. The architect and the artist work on the same Amsterdam pavilion.</p>
        <div className="personas">
          {personas.map(p => (
            <div key={p.id} className={`pcard ${pick === p.id ? 'on' : ''} ${pick && pick !== p.id ? 'off' : ''}`} style={{ ['--ph' as any]: p.hue }} onClick={() => setPick(p.id)}>
              <div className="pblob"><Avatar who={p.id} size={112} /></div>
              <h2>{p.name}</h2>
              <p className="role">{p.role}<br /><span>{p.org}</span></p>
              <p className="bio">{p.bio}</p>
              {pick === p.id && (
                <form className="pw" onSubmit={e => { e.preventDefault(); enter() }} onClick={e => e.stopPropagation()}>
                  <input ref={input} value={pw} onChange={e => setPw(e.target.value)} type="text" aria-label="Password" />
                  <button type="submit" aria-label="Enter"><ArrowRight20Regular /></button>
                </form>
              )}
              {pick !== p.id && <span className="hint">{p.city}</span>}
            </div>
          ))}
        </div>
      </main>

      <footer className="login-foot">
        <button className="fs" onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}><FullScreenMaximize20Regular /> Full screen</button>
        <span className="muted">Week 51 · 14 – 20 December 2026 · Amsterdam</span>
        <div className="variant">
          <button onClick={() => setPicker(x => !x)}><span className="vdot" style={{ background: `hsl(${v.hue} 70% 60%)` }} />Variant · <b>{v.name}</b> <ChevronDown16Regular /></button>
          {picker && (
            <div className="vpop">
              <h6>Choose an OS variant</h6>
              {VARIANTS.map(x => (
                <button key={x.id} className={x.id === variant ? 'on' : ''} onClick={() => { setVariant(x.id); setPicker(false) }}>
                  <span className="vdot" style={{ background: `hsl(${x.hue} 70% 60%)` }} />
                  <span><b>{x.name}</b><small>{x.tagline}</small><em>{x.description}</em></span>
                  {x.id === variant && <Checkmark16Regular />}
                </button>
              ))}
              <p className="muted">More variants can be added side by side. They share the same apps and data.</p>
            </div>
          )}
        </div>
      </footer>
    </div>
  )
}

function Clock() {
  return (
    <div className="clock">
      <b>16:20</b>
      <span>Friday 18 December</span>
    </div>
  )
}
