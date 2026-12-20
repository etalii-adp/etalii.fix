import { Suspense, useEffect, useState } from 'react'
import type { PersonaId } from '../bricks/data/types'
import { VARIANTS } from '../variants'
import { Login } from './Login'

// Hash routes keep the build working on any static host path:
//   #/                     login
//   #/<variant>/<persona>  a running variant
const parse = () => {
  const [, v, p] = location.hash.replace(/^#\/?/, '/').split('/')
  return { variant: VARIANTS.find(x => x.id === v)?.id ?? null, persona: (p === 'sander' || p === 'noor' ? p : null) as PersonaId | null }
}

export function App() {
  const [route, setRoute] = useState(parse)
  const [variant, setVariant] = useState(() => localStorage.getItem('etalii.variant') ?? VARIANTS[0].id)
  useEffect(() => { const f = () => setRoute(parse()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  useEffect(() => { localStorage.setItem('etalii.variant', variant) }, [variant])

  if (route.variant && route.persona) {
    const V = VARIANTS.find(x => x.id === route.variant)!.component
    return (
      <Suspense fallback={<div className="boot">Waking up…</div>}>
        <V key={`${route.variant}-${route.persona}`} persona={route.persona} onLogout={() => { location.hash = '#/' }} />
      </Suspense>
    )
  }
  return <Login variant={variant} setVariant={setVariant} onEnter={p => { location.hash = `#/${variant}/${p}` }} />
}
