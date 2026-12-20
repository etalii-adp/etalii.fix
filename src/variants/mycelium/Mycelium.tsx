// Variant 1 — "Mycelium".
// No taskbar, no window manager. One infinite canvas of gooey blobs that cluster by
// association; zoom is meaning (areas → clusters → items → apps → elements); the
// clipboard and browsing grow the graph; Ctrl+Space recalls work in the order it happened.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Dismiss16Regular, ArrowExpand20Regular, Pin16Regular, LinkMultiple20Regular, LayoutColumnTwoSplitRight20Regular } from '@fluentui/react-icons'
import type { Entity, LinkReason, PersonaId } from '../../bricks/data/types'
import { entities as seed, personaById } from '../../bricks/data/world'
import { buildEdges, edgeKey, history, neighbours, REASON_LABEL, visibleEntities, type Edge, type Overrides, type Visit } from '../../bricks/data/graph'
import { APPS, APP_SIZE, type AppHost } from '../../bricks/apps'
import { AppIcon, APP_META, Avatar, fmt } from '../../bricks/ui'
import { Illustration } from '../../bricks/ui/Illustration'
import { layout, centroid, bounds, type Lens, type P } from './layout'
import { camFor, camLerp, clamp, easeInOut, lerp, smooth, type Cam, type Rect } from './anim'
import { ENTITY_PHOTO } from '../../bricks/ui/photos'
import { buildChanges, type Change, type ChangeKind } from '../../bricks/data/changes'
import { createdAt } from '../../bricks/data/graph'
type TL = Visit & { kind?: ChangeKind; block?: string }
import { WaveGrid, type WaveGridHandle, type BgMode, type Site } from './WaveGrid'
import { drawField, drawLinkField, hslToRgb, type FieldShape, type FieldSeg, type LinkSeg } from './field'
import { Episodic, buildEpisodes } from './Episodic'
import { drawFieldGL, drawLinkFieldGL } from './gl'
const safely = (f: () => void) => { try { f() } catch { /* canvas without a usable context */ } }
import { ElementView } from './ElementView'
import { TPL, NEW, tileOptions, defaultTpl, slotRect, type TplId, type TileOption, type WS } from './tiles'
import { Hud } from './Hud'
import './mycelium.css'

const D = 124 // blob diameter in world units
// fixed stacking order of line types, back to front; lines of one type form one layer
const REASON_Z: Record<LinkReason, number> = { episode: 0, place: 1, person: 2, shared: 3, mentions: 4, about: 5, reply: 6, attachment: 7, navigated: 8, copied: 9, pasted: 9, yours: 10 }
const MAX_OPEN = 4
const ELEMENT_SIZE: [number, number] = [1760, 1080]

interface Disp { x: number; y: number; o: number; w?: number; h?: number }
interface Tiling { tpl: TplId; ids: string[]; ws: WS }
interface Toast { id: number; text: string; undo?: () => void }

export default function Mycelium({ persona, onLogout }: { persona: PersonaId; onLogout: () => void }) {
  const me = personaById(persona)
  const rootRef = useRef<HTMLDivElement>(null)
  const fieldRef = useRef<HTMLCanvasElement>(null)
  const linkRef = useRef<HTMLCanvasElement>(null)
  const [vp, setVp] = useState({ W: window.innerWidth, H: window.innerHeight })
  useEffect(() => { const f = () => setVp({ W: window.innerWidth, H: window.innerHeight }); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f) }, [])

  // ── world state (in memory only) ────────────────────────────────────────
  const [world, setWorld] = useState<Entity[]>(seed)
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set(seed.filter(e => e.app !== 'browser' || e.touches?.some(t => t.who === persona)).map(e => e.id)))
  const [overrides, setOverrides] = useState<Overrides>({ added: [], removed: new Set() })
  const [lens, setLens] = useState<Lens>('areas')
  const [pinned, setPinned] = useState<Map<string, P>>(new Map())
  const [open, setOpen] = useState<string[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [elementMode, setElementMode] = useState<string | null>(null)
  const [hoverEdge, setHoverEdge] = useState<string | null>(null)
  const [tiling, setTiling] = useState<Tiling | null>(null)
  const [jmenu, setJmenu] = useState<{ edge: string; panel: string } | null>(null)
  const jClose = useRef(0)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [help, setHelp] = useState(false)
  const [sessionVisits, setSessionVisits] = useState<Visit[]>([])
  const [sessionChanges, setSessionChanges] = useState<Change[]>([])
  const clock = useRef({ base: +new Date(me.now), start: Date.now() })
  const nowIso = () => { const d = new Date(clock.current.base + (Date.now() - clock.current.start) * 6); return `${d.getFullYear()}-12-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }

  const visible = useMemo(() => visibleEntities(persona, world).filter(e => revealed.has(e.id)), [persona, world, revealed])
  const byId = useMemo(() => new Map(visible.map(e => [e.id, e])), [visible])
  const edges = useMemo(() => buildEdges(persona, visible, overrides), [persona, visible, overrides])
  const focused = open.length ? open[open.length - 1] : null

  const toast = useCallback((text: string, undo?: () => void) => {
    const id = Math.random()
    setToasts(t => [...t.slice(-2), { id, text, undo }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4200)
  }, [])

  // ── layout (targets) ────────────────────────────────────────────────────
  const disp = useRef(new Map<string, Disp>())
  const spawn = useRef(new Map<string, P>())
  const lastPos = useRef(new Map<string, P>())
  const lastLens = useRef<Lens>(lens)
  const sizeOf = useCallback((id: string): [number, number] => {
    if (elementMode === id) return ELEMENT_SIZE
    const ti = tiling ? tiling.ids.indexOf(id) : -1
    if (tiling && ti >= 0) { const r = slotRect(tiling.ws, tiling.tpl, ti); return [r.w, r.h] }
    const e = byId.get(id)
    return e ? APP_SIZE[e.app] : [D, D]
  }, [byId, elementMode, tiling])
  const navState = useRef({ open, tiling, elementMode, selected, title: (id: string) => byId.get(id)?.title ?? id })
  navState.current = { open, tiling, elementMode, selected, title: (id: string) => byId.get(id)?.title ?? id }
  const sizeRef = useRef(sizeOf)
  sizeRef.current = sizeOf

  const lay = useMemo(() => {
    const big = new Map(open.map(id => { const [w, h] = sizeOf(id); return [id, Math.max(w, h) / 2 + 70] }))
    const lensChanged = lastLens.current !== lens
    lastLens.current = lens
    const l = layout(persona, visible, edges, lens, { prev: lensChanged ? undefined : lastPos.current, pinned: lensChanged ? undefined : pinned, big, spawn: spawn.current, anchor: open.at(-1) })
    lastPos.current = new Map(l.pos)
    // panels in a split layout sit in their slots, whatever the force layout says
    if (tiling) tiling.ids.forEach((id, i) => { if (!l.pos.has(id)) return; const r = slotRect(tiling.ws, tiling.tpl, i); l.pos.set(id, { x: r.x + r.w / 2, y: r.y + r.h / 2 }) })
    return l
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persona, visible, edges.length, overrides, lens, open.join(','), pinned, elementMode, tiling])

  const groupHue = useCallback((id: string) => lay.groups.find(g => g.id === lay.groupOf.get(id))?.hue ?? 200, [lay])

  // ── camera & animation loop ─────────────────────────────────────────────
  const cam = useRef<Cam>({ x: vp.W / 2, y: vp.H / 2, k: 0.1 })
  const flight = useRef<{ from: Cam; to: Cam; t0: number; dur: number } | null>(null)
  const waves = useRef<WaveGridHandle>(null)
  // background style (a setting): the wave grid, or Voronoi cells around the items
  const [bg, setBgState] = useState<BgMode>(() => (localStorage.getItem('etalii.bg') === 'voronoi' ? 'voronoi' : 'grid'))
  const setBg = (m: BgMode) => { setBgState(m); try { localStorage.setItem('etalii.bg', m) } catch { /* private mode */ } }
  const sitesRef = useRef<() => Site[]>(() => [])
  const lastWheelRipple = useRef(0)
  const rippleAt = (p: { x: number; y: number } | undefined, strength = 1) => {
    if (!p) return
    const c = cam.current
    waves.current?.ripple(p.x * c.k + c.x, p.y * c.k + c.y, strength)
  }
  const carry = useRef<{ id: string; from: P; to: P; c0: Cam; t0: number; dur: number } | null>(null)
  const zoomTo = useRef<{ k: number; ax: number; ay: number; wx: number; wy: number } | null>(null)
  const lastTick = useRef(0)
  const [, setFrame] = useState(0)
  const committed = useRef(true)
  useLayoutEffect(() => { committed.current = true })
  const fly = useCallback((to: Cam, dur = 900) => { flight.current = { from: { ...cam.current }, to, t0: performance.now(), dur } }, [])
  const flyRect = useCallback((r: Rect, fill = 0.88, dur?: number) => fly(camFor(r, vp.W, vp.H, fill), dur), [fly, vp])

  const fitAll = useCallback((dur?: number) => {
    const ps = [...lay.pos.values()]
    if (!ps.length) return
    const c = camFor(bounds(ps, 420), vp.W, vp.H, 0.95)
    const k = Math.min(c.k, 0.13)
    const cx = (vp.W / 2 - c.x) / c.k, cy = (vp.H / 2 - c.y) / c.k
    fly({ k, x: vp.W / 2 - cx * k, y: vp.H / 2 - cy * k }, dur)
  }, [lay, fly, vp])

  const first = useRef(true)
  useEffect(() => {
    if (!first.current) return
    first.current = false
    const ps = [...lay.pos.values()]
    const r = bounds(ps, 420)
    cam.current = camFor({ x: r.x - r.w * 2, y: r.y - r.h * 2, w: r.w * 5, h: r.h * 5 }, vp.W, vp.H)
    for (const [id, p] of lay.pos) disp.current.set(id, { x: p.x * 0.3, y: p.y * 0.3, o: 0 })
    setTimeout(() => { fitAll(1800); record({ kind: 'zoom' }) }, 60)
  }, [lay, vp, fitAll])

  useEffect(() => {
    let raf = 0
    const tick = (now: number) => {
      let moving = false
      const dt = Math.min(0.05, (now - (lastTick.current || now)) / 1000)
      lastTick.current = now
      const z = zoomTo.current
      if (z && !flight.current) {
        // ease the zoom in log space, keeping the point under the cursor fixed
        const c0 = cam.current
        const a = 1 - Math.exp(-dt * 11)
        let k = Math.exp(lerp(Math.log(c0.k), Math.log(z.k), a))
        if (Math.abs(Math.log(k / z.k)) < 0.002) { k = z.k; zoomTo.current = null }
        cam.current = { k, x: z.ax - z.wx * k, y: z.ay - z.wy * k }
        moving = true
      } else if (z) zoomTo.current = null
      const f = flight.current
      if (f) {
        const t = clamp((now - f.t0) / f.dur, 0, 1)
        cam.current = camLerp(f.from, f.to, easeInOut(t), vp.W, vp.H)
        if (t >= 1) flight.current = null
        moving = true
      }
      const cr = carry.current
      if (cr) {
        const t = clamp((now - cr.t0) / cr.dur, 0, 1), e = easeInOut(t)
        const x = lerp(cr.from.x, cr.to.x, e), y = lerp(cr.from.y, cr.to.y, e)
        disp.current.set(cr.id, { x, y, o: 1 })
        cam.current = { k: cr.c0.k, x: cr.c0.x - (x - cr.from.x) * cr.c0.k, y: cr.c0.y - (y - cr.from.y) * cr.c0.k }
        if (t >= 1) carry.current = null
        moving = true
      }
      for (const [id, p] of lay.pos) {
        if (cr && id === cr.id) continue
        const d = disp.current.get(id) ?? (() => { const s = spawn.current.get(id) ?? p; const n: Disp = { x: s.x, y: s.y, o: 0 }; disp.current.set(id, n); return n })() as Disp
        if (dragging.current?.id === id) continue
        const to = open.includes(id) ? 1 : 0
        const nx = lerp(d.x, p.x, 0.12), ny = lerp(d.y, p.y, 0.12), no = lerp(d.o, to, 0.16)
        if (Math.abs(nx - d.x) > 0.05 || Math.abs(ny - d.y) > 0.05 || Math.abs(no - d.o) > 0.001) moving = true
        // window size glides too (split layouts, element level), so panels never snap
        const [tw, th] = sizeRef.current(id)
        if (d.w === undefined || d.h === undefined) { d.w = tw; d.h = th }
        else if (Math.abs(d.w - tw) > 0.5 || Math.abs(d.h - th) > 0.5) { d.w = lerp(d.w, tw, 0.14); d.h = lerp(d.h, th, 0.14); moving = true }
        else { d.w = tw; d.h = th }
        d.x = nx; d.y = ny; d.o = Math.abs(no - to) < 0.002 ? to : no
      }
      // a navigation step is recorded when the camera rests
      const pr = pendingRecord.current
      if (pr && now - (pr.t ?? 0) > 300 && !flight.current && !zoomTo.current && !carry.current && !panning.current) {
        pendingRecord.current = null
        const st = navState.current, c1 = { ...cam.current }, h = hist.current
        const cur = h.stack[h.i]
        const lvl = levelOf(c1.k, st)
        const label = pr.kind === 'open' ? `opened “${st.title(pr.id!)}”` : pr.kind === 'close' ? `closed “${st.title(pr.id!)}”` : pr.kind === 'split' ? `${pr.label!.toLowerCase()}: “${st.title(pr.id!)}”` : `zoomed to ${lvl}`
        const same = cur && cur.open.join() === st.open.join() && cur.elementMode === st.elementMode && (cur.tiling?.ids.join() ?? '') === (st.tiling?.ids.join() ?? '')
        const camMoved = !cur || Math.abs(Math.log(c1.k / cur.cam.k)) > 0.3 || Math.hypot((vp.W / 2 - c1.x) / c1.k - (vp.W / 2 - cur.cam.x) / cur.cam.k, (vp.H / 2 - c1.y) / c1.k - (vp.H / 2 - cur.cam.y) / cur.cam.k) * c1.k > vp.W * 0.35
        if (!same || camMoved) {
          h.stack = [...h.stack.slice(0, h.i + 1), { cam: c1, open: [...st.open], tiling: st.tiling, elementMode: st.elementMode, selected: st.selected, label }].slice(-120)
          h.i = h.stack.length - 1
        }
      }
      // only ask for a new frame once the previous one is on screen; queuing renders faster than they
      // commit would keep restarting React's work and starve other updates (e.g. opening an item)
      if ((moving || dirty.current) && committed.current) { committed.current = false; dirty.current = false; setFrame(x => x + 1) }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [lay, open, vp])
  const dirty = useRef(false)

  const winRect = useCallback((id: string, useTarget = true): Rect => {
    const p = (useTarget ? lay.pos.get(id) : disp.current.get(id)) ?? { x: 0, y: 0 }
    const [w, h] = sizeOf(id)
    return { x: p.x - w / 2, y: p.y - h / 2, w, h }
  }, [lay, sizeOf])

  // ── history (spatial back / forward) ─────────────────────────────────────
  // the navigation sequence: every open, close, split and zoom becomes a step you can go back to.
  // A step is recorded once the camera has come to rest, as a snapshot of the whole view.
  type View = { cam: Cam; open: string[]; tiling: Tiling | null; elementMode: string | null; selected: string | null; label: string }
  const hist = useRef<{ stack: View[]; i: number }>({ stack: [], i: -1 })
  const pendingRecord = useRef<{ kind: 'open' | 'close' | 'split' | 'zoom'; id?: string; label?: string; t?: number } | null>(null)
  const record = (r: NonNullable<typeof pendingRecord.current>) => { if (!(r.kind === 'zoom' && pendingRecord.current && pendingRecord.current.kind !== 'zoom')) pendingRecord.current = { ...r, t: performance.now() } }
  const levelOf = (k: number, st: { open: string[]; elementMode: string | null }) => st.elementMode ? 'Elements' : st.open.length && k > 0.45 ? 'Apps' : k >= 0.26 ? 'Items' : k >= 0.075 ? 'Clusters' : 'Areas'

  // ── opening, travelling, linking ────────────────────────────────────────
  const openEntity = useCallback((id: string, from?: string, reason?: LinkReason, opts: { noHistory?: boolean } = {}) => {
    const ent = world.find(e => e.id === id)
    if (!ent) return
    if (!revealed.has(id)) {
      const base = (from && (disp.current.get(from) ?? lay.pos.get(from))) || { x: 0, y: 0 }
      const [w] = from ? sizeOf(from) : [D]
      spawn.current.set(id, { x: base.x + w / 2 + 700, y: base.y + 120 })
      setRevealed(s => new Set(s).add(id))
      if (reason === 'navigated') toast(`New page “${ent.title}” opened next to where you came from`)
    }
    if (from && reason && from !== id) {
      const k = edgeKey(from, id)
      if (reason === 'navigated' && !edges.some(e => e.id === k)) setOverrides(o => ({ ...o, added: [...o.added.filter(e => e.id !== k), { id: k, a: from, b: id, reason, weight: 1, t: nowIso() }] }))
    }
    if (tiling) {
      // split layout: an item opened from a panel takes that panel's place; anything else leaves the split
      if (tiling.ids.includes(id)) { setOpen(o => [...o.filter(x => x !== id), id]); setSelected(id); return }
      if (from && tiling.ids.includes(from)) {
        setTiling({ ...tiling, ids: tiling.ids.map(x => (x === from ? id : x)) })
        const r = slotRect(tiling.ws, tiling.tpl, tiling.ids.indexOf(from))
        disp.current.set(id, { ...(disp.current.get(from) ?? { x: r.x + r.w / 2, y: r.y + r.h / 2, o: 1 }), o: 1 })
        disp.current.set(from, { ...(lastPos.current.get(from) ?? lay.pos.get(from) ?? { x: 0, y: 0 }), o: 0 })
        setOpen(o => [...o.filter(x => x !== from && x !== id), id])
        rippleAt({ x: r.x + r.w / 2, y: r.y + r.h / 2 }, 0.8)
        setSelected(id)
        if (!opts.noHistory) record({ kind: 'open', id })
        setSessionVisits(v => (v.at(-1)?.id === id ? v : [...v, { t: nowIso(), id, what: 'Opened just now', who: persona }]))
        return
      }
      setTiling(null)
    }
    const fromEnt = from ? world.find(e => e.id === from) : undefined
    const carryOver = !!from && from !== id && open.includes(from) && !open.includes(id) && fromEnt?.app === ent.app
    if (carryOver) {
      // same app, another item: the window stays where it is and shows the new item,
      // while the canvas slides underneath it to that item's place
      const dA = disp.current.get(from!) ?? { x: 0, y: 0, o: 1 }
      const start = { x: dA.x, y: dA.y }
      disp.current.set(id, { x: start.x, y: start.y, o: 1 })
      const home = lay.pos.get(from!)
      disp.current.set(from!, { x: home?.x ?? start.x, y: home?.y ?? start.y, o: 0 })
      pendingCarry.current = { id, from: start }
      setOpen(o => [...o.filter(x => x !== from && x !== id), id])
    } else {
      setOpen(o => { const n = [...o.filter(x => x !== id), id]; return n.length > MAX_OPEN ? n.slice(n.length - MAX_OPEN) : n })
    }
    rippleAt(disp.current.get(id) ?? lay.pos.get(id) ?? spawn.current.get(id), 1)
    setSelected(id)
    setElementMode(m => (m === id ? m : null))
    if (!opts.noHistory) record({ kind: 'open', id })
    setSessionVisits(v => (v.at(-1)?.id === id ? v : [...v, { t: nowIso(), id, what: 'Opened just now', who: persona }]))
    if (!carryOver) pendingFly.current = id
  }, [world, revealed, lay, sizeOf, edges, toast, persona, open, tiling])
  const pendingFly = useRef<string | null>(null)
  const [navTick, setNavTick] = useState(0)
  const pendingCarry = useRef<{ id: string; from: P } | null>(null)
  useEffect(() => {
    const pc = pendingCarry.current
    if (pc && lay.pos.has(pc.id)) {
      pendingCarry.current = null
      const to = lay.pos.get(pc.id)!
      flight.current = null
      carry.current = { id: pc.id, from: pc.from, to: { x: to.x, y: to.y }, c0: { ...cam.current }, t0: performance.now(), dur: 850 }
    }
    const id = pendingFly.current
    if (id && id === elementMode) pendingFly.current = null // the element level frames itself (below)
    else if (id && lay.pos.has(id)) {
      pendingFly.current = null
      const r = winRect(id)
      const fill = elementMode === id ? 0.92 : 0.86
      // leave room on the right for the association rail
      const k0 = camFor(r, vp.W - 420, vp.H, fill).k
      const extra = 520 / k0
      flyRect({ x: r.x, y: r.y, w: r.w + extra, h: r.h }, fill)
    }
  }, [lay, flyRect, winRect, elementMode, vp, navTick])

  // the element level is its own depth: frame the whole layer whenever it opens or its layout settles
  useEffect(() => {
    if (!elementMode || !lay.pos.has(elementMode)) return
    const t = setTimeout(() => flyRect(winRect(elementMode), 0.95, 750), 30)
    return () => clearTimeout(t)
  }, [elementMode, lay, flyRect, winRect])

  // frame a split layout: the workspace fills the screen between the top and bottom bars
  const flyWs = useCallback((ws: WS, dur = 850) => {
    // keep clear of the level rail on the right
    const k = Math.min((vp.W - 190) / ws.w, (vp.H - 150) / ws.h)
    fly({ k, x: 30 + (vp.W - 190) / 2 - (ws.x + ws.w / 2) * k, y: 76 + (vp.H - 146) / 2 - (ws.y + ws.h / 2) * k }, dur)
  }, [fly, vp])

  const applyTile = useCallback((opt: TileOption, newId: string, panels: string[]) => {
    const ids = opt.slots.map(x => (x === NEW ? newId : x))
    let ws = tiling?.ws
    if (!ws) {
      const c = centroid(panels.filter(id => lay.pos.has(id)), lay.pos)
      const w = 2800, h = w * (vp.H - 150) / (vp.W - 190)
      ws = { x: c.x - w / 2, y: c.y - h / 2, w, h }
    }
    const t: Tiling = { tpl: opt.tpl, ids, ws }
    setTiling(ids.length > 1 ? t : null)
    if (!revealed.has(newId)) setRevealed(s => new Set(s).add(newId))
    setOpen([...ids.filter(x => x !== newId), newId])
    setSelected(newId)
    setElementMode(null)
    setJmenu(null); setHoverEdge(null)
    record({ kind: 'split', id: newId, label: opt.label })
    setSessionVisits(v => [...v, { t: nowIso(), id: newId, what: `Opened beside other panels (${opt.label.toLowerCase()})`, who: persona }])
    const i = ids.indexOf(newId), r = slotRect(ws, opt.tpl, i)
    rippleAt({ x: r.x + r.w / 2, y: r.y + r.h / 2 }, 1)
    if (ids.length > 1) flyWs(ws); else pendingFly.current = newId
    toast(ids.length > 1 ? `${ids.length} panels side by side. Esc closes the focused one` : 'Replaced the panel')
  }, [tiling, lay, vp, revealed, persona, flyWs, toast])

  useEffect(() => { if (elementMode) setTiling(null) }, [elementMode])

  const collapse = useCallback((id: string) => {
    rippleAt(disp.current.get(id), 0.8)
    record({ kind: 'close', id })
    if (tiling?.ids.includes(id)) {
      const rest = tiling.ids.filter(x => x !== id)
      setOpen(o => o.filter(x => x !== id))
      if (rest.length > 1) { const t = { tpl: defaultTpl(rest.length), ids: rest, ws: tiling.ws }; setTiling(t); flyWs(t.ws) }
      else { setTiling(null); if (rest[0]) pendingFly.current = rest[0] }
      return
    }
    setOpen(o => o.filter(x => x !== id))
    if (elementMode === id) setElementMode(null)
    const p = lay.pos.get(id)
    if (p) fly(camFor({ x: p.x - 900, y: p.y - 600, w: 1800, h: 1200 }, vp.W, vp.H, 0.9))
  }, [elementMode, lay, fly, vp, tiling, flyWs])

  const travelHistory = useCallback((dir: -1 | 1) => {
    const h = hist.current
    const i = h.i + dir
    if (i < 0 || i >= h.stack.length) { toast(dir < 0 ? 'Start of your trail' : 'End of your trail'); return }
    // restore the whole view: open panels, split layout, element level, selection and camera
    const from = h.stack[h.i], v = h.stack[i]
    h.i = i
    pendingRecord.current = null
    setOpen(v.open); setTiling(v.tiling); setElementMode(v.elementMode); setSelected(v.selected)
    zoomTo.current = null; carry.current = null
    // panels may have settled elsewhere since, so frame them again; a plain zoom step returns to its camera
    if (v.tiling) flyWs(v.tiling.ws)
    else if (v.open.length && !v.elementMode) { pendingFly.current = v.open[v.open.length - 1]; setNavTick(n => n + 1) }
    else if (!v.elementMode) fly(v.cam, 750)
    rippleAt({ x: (vp.W / 2 - v.cam.x) / v.cam.k, y: (vp.H / 2 - v.cam.y) / v.cam.k }, 0.6)
    toast(`${dir < 0 ? 'Back' : 'Forward'} to step ${i + 1} of ${h.stack.length}: ${v.label}${dir < 0 ? ` (undoing: ${from.label})` : ''}`)
  }, [toast, fly, vp, flyWs])

  const anchorId = () => focused ?? selected
  const traverseDir = useCallback((dx: number, dy: number) => {
    const id = anchorId()
    if (!id) return
    const p = lay.pos.get(id)!
    let best: string | null = null, score = -Infinity
    for (const { other } of neighbours(id, edges)) {
      const q = lay.pos.get(other); if (!q) continue
      const vx = q.x - p.x, vy = q.y - p.y, len = Math.hypot(vx, vy) || 1
      const cos = (vx * dx + vy * dy) / len
      if (cos < 0.3) continue
      const s = cos * 2 - len / 3000
      if (s > score) { score = s; best = other }
    }
    if (best) openEntity(best, id)
    else toast('No association in that direction')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lay, edges, openEntity, toast, focused, selected])

  const logChange = (kind: ChangeKind, id: string, what: string, edge?: string) => setSessionChanges(c => [...c, { t: nowIso(), kind, id, who: persona, what, edge }])
  const addUserLink = useCallback((a: string, b: string) => {
    const k = edgeKey(a, b)
    const t = nowIso()
    const what = `“${byId.get(a)?.title}” ↔ “${byId.get(b)?.title}”`
    setOverrides(o => ({ added: [...o.added.filter(e => e.id !== k), { id: k, a, b, reason: 'yours', weight: 1, user: true, t }], removed: new Set([...o.removed].filter(x => x !== k)) }))
    logChange('linked', b, `Linked ${what}`, k)
    toast(`Linked “${byId.get(a)?.title}” with “${byId.get(b)?.title}”`, () => { setOverrides(o => ({ ...o, added: o.added.filter(e => e.id !== k) })); logChange('undo', b, `Undid: linked ${what}`, k) })
  }, [byId, toast])
  const removeLink = useCallback((e: Edge) => {
    const what = `“${byId.get(e.a)?.title}” ↔ “${byId.get(e.b)?.title}”`
    setOverrides(o => ({ added: o.added.filter(x => x.id !== e.id), removed: new Set(o.removed).add(e.id) }))
    logChange('unlinked', e.b, `Unlinked ${what}`, e.id)
    toast(`Association removed (${REASON_LABEL[e.reason]})`, () => { setOverrides(o => { const r = new Set(o.removed); r.delete(e.id); return { ...o, removed: r } }); logChange('undo', e.b, `Undid: unlinked ${what}`, e.id) })
  }, [toast, byId])

  // a new lens rearranges everything: frame the result
  const lensSeen = useRef(lens)
  useEffect(() => { if (lensSeen.current !== lens) { lensSeen.current = lens; setOpen([]); setElementMode(null); setTimeout(() => fitAll(1000), 50) } }, [lens, fitAll])

  // test / demo hook
  useEffect(() => { (window as any).__myc = { hist: () => ({ i: hist.current.i, labels: hist.current.stack.map(v => v.label), pr: pendingRecord.current, f: !!flight.current, z: !!zoomTo.current, c: !!carry.current }), dbg: () => ({ c: committed.current, f: flight.current, cam: cam.current, now: performance.now() }), open: openEntity, setLens, fitAll, look: (id: string, k = 0.5) => { const p = lay.pos.get(id); if (p) fly({ k, x: vp.W / 2 - p.x * k, y: vp.H / 2 - p.y * k }, 300) } } }, [openEntity, fitAll, lay, fly, vp])

  // ── host for app bricks ─────────────────────────────────────────────────
  const host: AppHost = useMemo(() => ({
    persona, entities: visibleEntities(persona, world),
    open: (id, from, reason) => openEntity(id, from, reason),
    related: id => neighbours(id, edges).map(n => byId.get(n.other)!).filter(Boolean),
  }), [persona, world, openEntity, edges, byId])

  // ── visible clipboard ───────────────────────────────────────────────────
  const lastClip = useRef<string | null>(null)
  useEffect(() => {
    const entityAt = (n: Node | null) => (n instanceof Element ? n : n?.parentElement)?.closest('[data-entity]')?.getAttribute('data-entity') ?? null
    const onCopy = () => {
      const sel = document.getSelection()
      const text = sel?.toString().trim()
      const src = entityAt(sel?.anchorNode ?? null)
      if (!text || !src) return
      const id = `cl-u${Date.now()}`
      const srcE = world.find(e => e.id === src)!
      const clip: Entity = { id, app: 'clip', title: `“${text.slice(0, 38)}${text.length > 38 ? '…' : ''}”`, subtitle: 'Copied just now', visibleTo: [persona], cluster: { [persona]: srcE.cluster[persona] },
        links: [{ to: src, reason: 'copied', label: 'copied from' }], touches: [{ who: persona, t: nowIso(), what: 'Copied text' }], data: { text, from: src, into: [] } }
      const base = disp.current.get(src) ?? { x: 0, y: 0 }
      const [w, h] = sizeOf(src)
      spawn.current.set(id, { x: base.x + w / 2 + 160, y: base.y - h / 2 + 80 })
      setWorld(wd => [...wd, clip]); setRevealed(s => new Set(s).add(id))
      lastClip.current = id
      toast(`Copied. The clip now lives on your canvas, linked to “${srcE.title}”`)
    }
    const onPaste = (ev: ClipboardEvent) => {
      const target = entityAt(ev.target as Node)
      const cid = lastClip.current
      if (!target || !cid) return
      const el = ev.target as HTMLElement
      if (el.isContentEditable) { ev.preventDefault(); const t = ev.clipboardData?.getData('text/plain') ?? ''; document.execCommand('insertText', false, t) }
      setWorld(wd => wd.map(e => e.id === cid && !e.data.into.includes(target) ? { ...e, links: [...(e.links ?? []), { to: target, reason: 'pasted', label: 'pasted into' }], data: { ...e.data, into: [...e.data.into, target] } } : e))
      toast(`Pasted. The clip is now linked to “${world.find(e => e.id === target)?.title}” too`)
    }
    document.addEventListener('copy', onCopy)
    document.addEventListener('paste', onPaste)
    return () => { document.removeEventListener('copy', onCopy); document.removeEventListener('paste', onPaste) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, persona, sizeOf, toast])

  // ── episodic recall (Ctrl+Space) ────────────────────────────────────────
  const visits = useMemo(() => {
    const all = [...history(persona, visible), ...sessionVisits].filter(v => byId.has(v.id))
    const out: Visit[] = []
    for (const v of all) if (out.at(-1)?.id !== v.id) out.push(v)
    return out
  }, [persona, visible, sessionVisits, byId])
  // two timelines: Activity (what you worked on) and Changes (what changed, incl. undo/redo).
  // At the element level both are scoped to the open document.
  const changes = useMemo(() => buildChanges(persona, visible, edges, sessionChanges), [persona, visible, edges, sessionChanges])
  const activityList: TL[] = useMemo(() => {
    if (!elementMode) return visits
    const doc = byId.get(elementMode)
    const own = [...(doc?.touches ?? []).map(t => ({ t: t.t, id: elementMode, what: t.what, who: t.who })), ...sessionVisits.filter(v => v.id === elementMode)]
    return own.sort((a, b) => a.t.localeCompare(b.t))
  }, [visits, elementMode, byId, sessionVisits])
  const changeList: TL[] = useMemo(() => changes.filter(c => !elementMode || c.id === elementMode).map(c => ({ t: c.t, id: c.id, what: c.what, who: c.who, kind: c.kind, block: c.block })), [changes, elementMode])
  const [epi, setEpi] = useState<{ index: number; cue: string | null; before: Cam; mode: 'activity' | 'changes' } | null>(null)
  const epiList = useMemo(() => {
    const base = epi?.mode === 'changes' ? changeList : activityList
    if (!epi?.cue) return base
    return base.filter(v => { const e = byId.get(v.id)!; return v.id === epi.cue || e.people?.includes(epi.cue!) || e.place === epi.cue || edges.some(x => (x.a === v.id && x.b === epi.cue) || (x.b === v.id && x.a === epi.cue)) })
  }, [activityList, changeList, epi?.mode, epi?.cue, byId, edges])
  const epiOpen = useCallback((mode: 'activity' | 'changes' = 'activity') => {
    const list = mode === 'changes' ? changeList : activityList
    setEpi(e => ({ index: Math.max(0, list.length - (mode === 'activity' && !elementMode ? 2 : 1)), cue: null, before: e?.before ?? { ...cam.current }, mode }))
    if (elementMode) return // the element layer stays framed; its own content travels in time
    const trail = list.slice(-16).map(v => lay.pos.get(v.id)).filter(Boolean) as P[]
    if (trail.length) { const r = bounds(trail, 500); flyRect({ x: r.x, y: r.y - r.h * 0.05, w: r.w, h: r.h * 1.5 }, 0.9, 650) }
  }, [activityList, changeList, lay, flyRect, elementMode])
  // time travel: while browsing Changes, the graph (or the document) is shown as it was then
  const asOf = epi?.mode === 'changes' ? epiList[clamp(epi.index, 0, epiList.length - 1)]?.t ?? null : null
  const hiddenAt = useMemo(() => asOf ? new Set(visible.filter(e => createdAt(e) > asOf).map(e => e.id)) : null, [asOf, visible])
  const edgeHidden = (ed: Edge) => !!asOf && ((ed.t ?? '') > asOf || !!hiddenAt?.has(ed.a) || !!hiddenAt?.has(ed.b))
  const epiCommit = useCallback((id?: string) => {
    setEpi(e => {
      const v = id ?? (e ? epiList[clamp(e.index, 0, epiList.length - 1)]?.id : undefined)
      if (v) setTimeout(() => openEntity(v), 0)
      return null
    })
  }, [epiList, openEntity])
  const epiCancel = useCallback(() => { setEpi(e => { if (e) fly(e.before, 600); return null }) }, [fly])

  // ── keyboard ────────────────────────────────────────────────────────────
  useEffect(() => {
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName))
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.code === 'Space') {
        e.preventDefault()
        if (!epi) epiOpen()
        else setEpi(s => s && { ...s, index: clamp(s.index + (e.shiftKey ? 1 : -1), 0, epiList.length - 1) })
        return
      }
      if (epi) {
        if (e.key === 'Escape') { e.preventDefault(); epiCancel() }
        if (e.key === 'Tab') { e.preventDefault(); epiOpen(epi.mode === 'activity' ? 'changes' : 'activity') }
        if (e.key === 'ArrowLeft') setEpi(s => s && { ...s, index: clamp(s.index - 1, 0, epiList.length - 1) })
        if (e.key === 'ArrowRight') setEpi(s => s && { ...s, index: clamp(s.index + 1, 0, epiList.length - 1) })
        if (e.key === 'Enter') epiCommit()
        return
      }
      if (e.altKey && e.shiftKey && e.key.startsWith('Arrow')) {
        e.preventDefault()
        const m: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
        traverseDir(...m[e.key]); return
      }
      if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); travelHistory(e.key === 'ArrowLeft' ? -1 : 1); return }
      if (e.ctrlKey && e.key === '0') { e.preventDefault(); fitAll(); return }
      if (typing(e.target)) return
      if (e.key === 'Escape') {
        if (help) setHelp(false)
        else if (elementMode) setElementMode(null)
        else if (focused) collapse(focused)
        else if (selected) setSelected(null)
        else fitAll()
      }
      if (e.key === '?') setHelp(h => !h)
      if (e.key === 'Enter' && selected) openEntity(selected)
      if (e.key.toLowerCase() === 'l' && !e.ctrlKey && !e.metaKey) setLens(l => (['areas', 'people', 'places', 'time'] as Lens[])[(['areas', 'people', 'places', 'time'].indexOf(l) + 1) % 4])
    }
    const up = (e: KeyboardEvent) => { if (e.key === 'Control' && epi) epiCommit() }
    window.addEventListener('keydown', down, { capture: true })
    window.addEventListener('keyup', up, { capture: true })
    const mouse = (e: MouseEvent) => { if (e.button === 3 || e.button === 4) { e.preventDefault(); travelHistory(e.button === 3 ? -1 : 1) } }
    window.addEventListener('mouseup', mouse)
    return () => { window.removeEventListener('keydown', down, { capture: true }); window.removeEventListener('keyup', up, { capture: true }); window.removeEventListener('mouseup', mouse) }
  }, [epi, epiOpen, epiCommit, epiCancel, epiList.length, traverseDir, travelHistory, fitAll, help, elementMode, focused, selected, collapse, openEntity])

  // ── pointer: pan, zoom, drag ────────────────────────────────────────────
  const dragging = useRef<{ id: string; sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null)
  const panning = useRef<{ sx: number; sy: number; cx: number; cy: number } | null>(null)
  const toWorld = (sx: number, sy: number) => ({ x: (sx - cam.current.x) / cam.current.k, y: (sy - cam.current.y) / cam.current.k })

  useEffect(() => {
    const el = rootRef.current!
    const wheel = (e: WheelEvent) => {
      const t = e.target as HTMLElement
      if (epi) { e.preventDefault(); return }
      const inApp = t.closest('.win-body')
      if (inApp && !e.ctrlKey) {
        const sc = findScrollable(t, inApp as HTMLElement, e.deltaY)
        if (sc) return
      }
      e.preventDefault()
      flight.current = null
      // wheel steps add up to a zoom target; the animation loop glides towards it, so zooming
      // feels continuous instead of jumping a notch per wheel click
      const c = cam.current
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY
      const f = Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0016))
      const z0 = zoomTo.current
      const k = clamp((z0?.k ?? c.k) * f, 0.025, 3.2)
      const w = toWorld(e.clientX, e.clientY)
      zoomTo.current = { k, ax: e.clientX, ay: e.clientY, wx: w.x, wy: w.y }
      record({ kind: 'zoom' })
      // deep zoom: past the app, into its elements (documents only)
      if (focused && byId.get(focused)?.app === 'editor') {
        const fitK = camFor(winRect(focused), vp.W, vp.H, 0.86).k
        if (!elementMode && e.deltaY < 0 && k > fitK * 1.5) { setElementMode(focused); pendingFly.current = focused; toast('Element level: every paragraph, image and clip with its links and full history') }
        if (elementMode === focused && e.deltaY > 0 && k < camFor(winRect(focused), vp.W, vp.H, 0.94).k * 0.7) setElementMode(null)
      }
      const nowT = performance.now()
      if (nowT - lastWheelRipple.current > 380) { lastWheelRipple.current = nowT; waves.current?.ripple(e.clientX, e.clientY, 0.55) }
      dirty.current = true
    }
    // the canvas never scrolls as a document; undo any scroll that focus or scrollIntoView causes
    const noScroll = () => { if (el.scrollLeft || el.scrollTop) { el.scrollLeft = 0; el.scrollTop = 0 } }
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('scroll', noScroll)
    return () => { el.removeEventListener('wheel', wheel); el.removeEventListener('scroll', noScroll) }
  }, [epi, focused, byId, elementMode, winRect, vp, toast])

  const onBgDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    flight.current = null
    zoomTo.current = null
    panning.current = { sx: e.clientX, sy: e.clientY, cx: cam.current.x, cy: cam.current.y }
    ;(e.target as Element).setPointerCapture(e.pointerId)
  }
  const onBgMove = (e: React.PointerEvent) => {
    const p = panning.current
    if (p) { cam.current = { ...cam.current, x: p.cx + e.clientX - p.sx, y: p.cy + e.clientY - p.sy }; dirty.current = true }
  }
  const onBgUp = (e: React.PointerEvent) => {
    const p = panning.current
    panning.current = null
    if (p && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 4) setSelected(null)
  }

  const onNodeDown = (id: string) => (e: React.PointerEvent) => {
    if (e.button !== 0) return
    e.stopPropagation()
    const d = disp.current.get(id)!
    dragging.current = { id, sx: e.clientX, sy: e.clientY, ox: d.x, oy: d.y, moved: false }
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
  }
  const onNodeMove = (e: React.PointerEvent) => {
    const g = dragging.current
    if (!g) return
    const dx = (e.clientX - g.sx) / cam.current.k, dy = (e.clientY - g.sy) / cam.current.k
    if (!g.moved && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 5) return
    g.moved = true
    const d = disp.current.get(g.id)!
    d.x = g.ox + dx; d.y = g.oy + dy
    dirty.current = true
  }
  const onNodeUp = (id: string) => (e: React.PointerEvent) => {
    const g = dragging.current
    dragging.current = null
    if (!g) return
    if (!g.moved) { setSelected(id); return }
    const d = disp.current.get(id)!
    let drop: string | null = null
    for (const [oid, q] of disp.current) if (oid !== id && lay.pos.has(oid) && !open.includes(oid) && Math.hypot(q.x - d.x, q.y - d.y) < D * 0.8) drop = oid
    if (drop) { addUserLink(id, drop); d.x = g.ox; d.y = g.oy; return }
    setPinned(m => new Map(m).set(id, { x: d.x, y: d.y }))
  }

  // ── derived per frame ───────────────────────────────────────────────────
  const c = cam.current
  const k = c.k
  const itemA = smooth(0.17, 0.26, k)
  const clusterA = smooth(0.055, 0.085, k) * (1 - smooth(0.22, 0.32, k))
  const areaA = 1 - smooth(0.06, 0.09, k)
  const level = epi ? 'Recall' : elementMode ? 'Elements' : focused && k > 0.45 ? 'Apps' : k >= 0.26 ? 'Items' : k >= 0.075 ? 'Clusters' : 'Areas'
  const S = (p: P) => ({ x: p.x * k + c.x, y: p.y * k + c.y })
  // focus (selected/open item) and hover are two separate highlights; hovering never clears the focus one
  const active = selected ?? focused
  const activeEdges = new Set(active ? neighbours(active, edges).map(n => n.edge.id) : [])
  const gooR = 72 * Math.max(1, 0.42 / k)
  const pos = (id: string) => disp.current.get(id) ?? lay.pos.get(id) ?? { x: 0, y: 0, o: 0 }
  sitesRef.current = () => {
    const c0 = cam.current, out: Site[] = [], seen = new Set<string>()
    for (const e of visible) {
      if (hiddenAt?.has(e.id)) continue
      const d = disp.current.get(e.id) ?? lay.pos.get(e.id)
      if (!d) continue
      const x = d.x * c0.k + c0.x, y = d.y * c0.k + c0.y, key = `${Math.round(x)}:${Math.round(y)}`
      if (seen.has(key)) continue // coincident sites break the diagram
      seen.add(key)
      out.push({ x, y, hue: groupHue(e.id) })
    }
    return out
  }
  const dsz = (id: string): [number, number] => { const d = disp.current.get(id); if (d?.w !== undefined && d.h !== undefined) return [d.w, d.h]; return sizeOf(id) }

  // panels the user can see right now: the split layout, or loose open windows on screen
  const panels = (() => {
    if (tiling) return { tpl: tiling.tpl, ids: tiling.ids }
    const ids = open.filter(id => {
      if (id === elementMode) return false
      const d = disp.current.get(id); if (!d || d.o < 0.9) return false
      const p = S(d); return p.x > 0 && p.x < vp.W && p.y > 0 && p.y < vp.H
    }).slice(-4)
    if (ids.length < 2) return { tpl: 'one' as TplId, ids }
    const ps = ids.map(id => pos(id))
    const xs = ps.map(p => p.x), ys = ps.map(p => p.y)
    const wide = Math.max(...xs) - Math.min(...xs) >= Math.max(...ys) - Math.min(...ys)
    const sorted = ids.length === 4 ? [...ids].sort((a, b) => (pos(a).y - pos(b).y) || (pos(a).x - pos(b).x)) : [...ids].sort((a, b) => wide ? pos(a).x - pos(b).x : pos(a).y - pos(b).y)
    return { tpl: defaultTpl(ids.length, wide), ids: sorted }
  })()
  const panelSet = new Set(panels.ids)

  // metaball field shapes (screen space)
  const fieldShapes: FieldShape[] = visible.map(e => {
    const d = pos(e.id) as Disp
    const sc = S(d)
    const rgb = hslToRgb(groupHue(e.id), 70, 58)
    const o = d.o ?? 0
    if (elementMode === e.id || hiddenAt?.has(e.id)) return { x: sc.x, y: sc.y, r: -1e5, rgb }
    if (o > 0.001) {
      // blend continuously from the blob circle into the window rectangle, so nothing jumps
      const [w, h] = dsz(e.id)
      const r = 26 * Math.min(1, k * 2) + 14
      const r0 = gooR * k * 0.62
      return { x: sc.x, y: sc.y, w: Math.max(0, (lerp(D, w, o) * k - r * 2) * smooth(0, 0.35, o)), h: Math.max(0, (lerp(D, h, o) * k - r * 2) * smooth(0, 0.35, o)), r: lerp(r0, r, smooth(0, 0.35, o)), rgb }
    }
    return { x: sc.x, y: sc.y, r: gooR * k * 0.62, rgb }
  })
  const spread = clamp(gooR * k * 1.05, 14, 140)
  
  // stretchy membrane links + sockets (item level)
  const rimR = (D / 2 + 13) * k
  const nodeR = (id: string) => { const o = (pos(id) as Disp).o ?? 0; if (o > 0.3) { const [w, h] = dsz(id); return Math.min(w, h) * k * 0.16 + rimR } return rimR }

  const groupLinks = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of edges) {
      const ga = lay.groupOf.get(e.a), gb = lay.groupOf.get(e.b)
      if (!ga || !gb || ga === gb || e.reason === 'episode') continue
      const key = ga < gb ? `${ga}|${gb}` : `${gb}|${ga}`
      m.set(key, (m.get(key) ?? 0) + 1)
    }
    return [...m.entries()]
  }, [edges, lay])

  const curve = (a: P, b: P, bend = 0) => {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y
    return { d: `M${a.x} ${a.y} Q${mx - dy * bend} ${my + dx * bend} ${b.x} ${b.y}`, mid: { x: mx - dy * bend * 0.5, y: my + dx * bend * 0.5 } }
  }

  // ── one metaball field for links + sockets: lines melt into the circles they connect ──
  const REASON_RGB: Partial<Record<string, [number, number, number]>> = { copied: [243, 193, 75], pasted: [243, 193, 75], navigated: [102, 212, 255], yours: [255, 255, 255] }
  const shade = (rgb: [number, number, number], f: number): [number, number, number] => [Math.min(255, rgb[0] * f), Math.min(255, rgb[1] * f), Math.min(255, rgb[2] * f)]
  const linkShapes: FieldShape[] = []
  const linkSegs: LinkSeg[] = []
  const nodeIndex = new Map<string, number>()
  const junctions: { edge: Edge; panel: string; other: string; x: number; y: number; ang: number }[] = []
  // one icon per line where it meets a panel; icons that would sit on top of each other slide apart along the border
  const addJunction = (j: (typeof junctions)[number], side: 'v' | 'h') => {
    if (j.x < 12 || j.y < 12 || j.x > vp.W - 12 || j.y > vp.H - 12) return
    for (let n = 0; n < 12 && junctions.some(o => o.panel === j.panel && Math.hypot(o.x - j.x, o.y - j.y) < 32); n++) { if (side === 'v') j.y += 34; else j.x += 34 }
    junctions.push(j)
  }
  const clusterSegs: FieldSeg[] = []
  if (itemA > 0.01) {
    for (const e of visible) {
      const d = pos(e.id) as Disp
      const p = S(d), o = d.o ?? 0
      const hot = selected === e.id || focused === e.id
      const rgb = hslToRgb(groupHue(e.id), 85, hot ? 78 : active ? 44 : 62)
      nodeIndex.set(e.id, linkShapes.length)
      if (elementMode === e.id || hiddenAt?.has(e.id)) linkShapes.push({ x: p.x, y: p.y, r: -1e5, rgb }) // placeholder: no goo (element level, or not created yet)
      else if (o > 0.3) { const [w, h] = dsz(e.id); linkShapes.push({ x: p.x, y: p.y, w: lerp(D, w, o) * k - 16, h: lerp(D, h, o) * k - 16, r: 8, rgb }) }
      else linkShapes.push({ x: p.x, y: p.y, r: rimR, rgb })
    }
    for (const ed of edges) {
      if (!lay.pos.has(ed.a) || !lay.pos.has(ed.b)) continue
      if (elementMode && (ed.a === elementMode || ed.b === elementMode)) continue // the element layer draws its own links
      if (edgeHidden(ed)) continue
      let a = S(pos(ed.a)), b = S(pos(ed.b))
      // a line meets an open panel at its border, where it melts into the panel's goo
      const clip = (id: string, p: P, q: P): (P & { side: 'v' | 'h' }) | null => {
        const o = (pos(id) as Disp).o ?? 0
        if (o <= 0.3) return null
        const [w, h] = dsz(id), hw = (lerp(D, w, o) * k) / 2, hh = (lerp(D, h, o) * k) / 2
        const dx = q.x - p.x, dy = q.y - p.y
        const tx = dx ? hw / Math.abs(dx) : 1e9, ty = dy ? hh / Math.abs(dy) : 1e9, t = Math.min(tx, ty)
        return t < 1 ? { x: p.x + dx * t, y: p.y + dy * t, side: tx < ty ? 'v' as const : 'h' as const } : null
      }
      const ca = clip(ed.a, a, b), cb = clip(ed.b, b, a)
      const showJ = !epi && !elementMode && k > 0.22
      if (showJ && ca && panelSet.has(ed.a) && !panelSet.has(ed.b) && ((pos(ed.a) as Disp).o ?? 0) > 0.9) addJunction({ edge: ed, panel: ed.a, other: ed.b, x: ca.x, y: ca.y, ang: Math.atan2(b.y - a.y, b.x - a.x) }, ca.side)
      if (showJ && cb && panelSet.has(ed.b) && !panelSet.has(ed.a) && ((pos(ed.b) as Disp).o ?? 0) > 0.9) addJunction({ edge: ed, panel: ed.b, other: ed.a, x: cb.x, y: cb.y, ang: Math.atan2(a.y - b.y, a.x - b.x) }, cb.side)
      if (ca) a = ca
      if (cb) b = cb
      const on = activeEdges.has(ed.id), hov = hoverEdge === ed.id
      const base = REASON_RGB[ed.reason] ?? hslToRgb(groupHue(ed.a), 85, 72)
      const lit = shade(base, on ? 1.15 : active ? 0.42 : 0.62 + ed.weight * 0.3)
      // hover: a whiter, thicker line, independent of what is focused
      const rgb: [number, number, number] = hov ? [lerp(lit[0], 255, 0.55), lerp(lit[1], 255, 0.55), lerp(lit[2], 255, 0.55)] : lit
      const r = Math.min(nodeR(ed.a), nodeR(ed.b)) * (on || hov ? 1 : 0.78)
      const L = Math.hypot(b.x - a.x, b.y - a.y)
      const mid = hov ? 3.6 : on ? 2.4 : ed.reason === 'episode' ? 0.7 : 0.9 + ed.weight * 0.9
      const ia = nodeIndex.get(ed.a), ib = nodeIndex.get(ed.b)
      if (ia === undefined || ib === undefined) continue
      linkSegs.push({ x: a.x, y: a.y, x2: b.x, y2: b.y, re: r * 0.66, rm: mid, neck: Math.min(r * 1.75, L * 0.38) * 0.7, rgb, a: ia, b: ib, z: REASON_Z[ed.reason] }) // permanent: focus and hover never reorder lines
    }
  }
  if (clusterA > 0.01) {
    for (const [key, n] of groupLinks) {
      const [ga, gb] = key.split('|')
      const A = lay.groups.find(g => g.id === ga), B = lay.groups.find(g => g.id === gb)
      if (!A || !B) continue
      const a = S(centroid(A.members, disp.current)), b = S(centroid(B.members, disp.current))
      const r = (16 + Math.min(n, 8) * 3) * clusterA
      const L = Math.hypot(b.x - a.x, b.y - a.y)
      clusterSegs.push({ x: a.x, y: a.y, x2: b.x, y2: b.y, re: r, rm: (1.2 + Math.min(n, 8) * 0.45) * clusterA, neck: Math.min(r * 2.5, L * 0.38), rgb: [190, 205, 250] })
    }
  }
  linkSegs.sort((p, q) => (p.z ?? 0) - (q.z ?? 0)) // fixed layer order: one layer per line type
  const linkSpread = clamp(rimR * 0.38, 4, 44)
  useLayoutEffect(() => {
    // on the graphics card when possible (WebGL2); the JavaScript version is the fallback
    if (fieldRef.current && !drawFieldGL(fieldRef.current, vp.W, vp.H, fieldShapes, spread, clusterSegs, 2)) safely(() => drawField(fieldRef.current!, vp.W, vp.H, fieldShapes, spread, clusterSegs, 3))
    if (linkRef.current && !drawLinkFieldGL(linkRef.current, vp.W, vp.H, linkShapes, linkSegs, linkSpread, 1)) safely(() => drawLinkField(linkRef.current!, vp.W, vp.H, linkShapes, linkSegs, linkSpread, 2))
  })

  const trail = epi && !elementMode ? epiList.slice(Math.max(0, epi.index - 6), epi.index + 7) : []

  return (
    <div ref={rootRef} className={`myc lvl-${level.toLowerCase()} ${epi ? 'recall' : ''}`} style={{ ['--k' as any]: k }}>
      <div className="myc-bg" onPointerDown={onBgDown} onPointerMove={onBgMove} onPointerUp={onBgUp} onDoubleClick={e => { const w = toWorld(e.clientX, e.clientY); waves.current?.ripple(e.clientX, e.clientY, 1); fly({ k: k * 2, x: e.clientX - w.x * k * 2, y: e.clientY - w.y * k * 2 }, 500) }}><WaveGrid ref={waves} cam={cam} mode={bg} sites={sitesRef} /></div>

      <canvas ref={fieldRef} className="field" style={{ opacity: lerp(0.95, 0.42, itemA) }} />
      <canvas ref={linkRef} className="field linkfield" style={{ opacity: itemA * 0.92, display: itemA > 0.01 ? undefined : 'none' }} />

      <svg className="links" width={vp.W} height={vp.H}>
        <defs>
          <filter id="mgoo" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur in="SourceGraphic" stdDeviation="3.2" result="b" /><feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" /></filter>
        </defs>
        <defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="currentColor" /></marker></defs>
        {itemA > 0.01 && [...edges].sort((p, q) => REASON_Z[p.reason] - REASON_Z[q.reason]).map(ed => {
          if (!lay.pos.has(ed.a) || !lay.pos.has(ed.b)) return null
          if (elementMode && (ed.a === elementMode || ed.b === elementMode)) return null
          if (edgeHidden(ed)) return null
          const a = S(pos(ed.a)), b = S(pos(ed.b))
          const on = activeEdges.has(ed.id) || hoverEdge === ed.id
          const cv = curve(a, b)
          const hue = groupHue(ed.a)
          return (
            <g key={ed.id} className={`edge r-${ed.reason} ${on ? 'on' : ''}`} style={{ opacity: itemA, color: `hsl(${hue} 85% 72%)` }}>
              <path d={cv.d} className="hit" onPointerEnter={() => setHoverEdge(ed.id)} onPointerLeave={() => setHoverEdge(null)}
                onClick={() => { const from = active ?? ed.a; const to = from === ed.a ? ed.b : ed.a; openEntity(to, from) }}
                onContextMenu={ev => { ev.preventDefault(); removeLink(ed) }} />
              {on && <foreignObject x={cv.mid.x - 90} y={cv.mid.y - 13} width="180" height="26"><div className={`edge-label ${hoverEdge === ed.id ? 'hov' : ''}`}>{ed.label ?? REASON_LABEL[ed.reason]}{ed.user ? ' · yours' : ''}</div></foreignObject>}
            </g>
          )
        })}
        {epi && trail.length > 1 && (
          <g className="trail">
            <path d={trail.map((v, i) => { const p = S(pos(v.id)); return `${i ? 'L' : 'M'}${p.x} ${p.y}` }).join(' ')} />
            {trail.map((v, i) => { const p = S(pos(v.id)); const cur = epiList[epi.index]?.id === v.id; return <g key={i} transform={`translate(${p.x} ${p.y})`} className={cur ? 'cur' : ''}><circle r={cur ? 20 : 12} /><text dy="4">{fmt.time(v.t)}</text></g> })}
          </g>
        )}
      </svg>

      <div className="world" style={{ transform: `translate(${c.x}px, ${c.y}px) scale(${k})` }}>
        {visible.map(e => {
          const d = pos(e.id) as Disp
          const o = d.o ?? 0
          const isOpen = open.includes(e.id) || o > 0.02
          const [w, h] = dsz(e.id)
          const ww = lerp(D, w, o), hh = lerp(D, h, o)
          const z = isOpen ? 10 + open.indexOf(e.id) : selected === e.id ? 5 : 1
          const nodeA = hiddenAt?.has(e.id) ? 0.07 : open.includes(e.id) ? 1 : Math.max(itemA, smooth(0, 0.5, o)) // fade, never pop; ghost if not created yet
          if (nodeA < 0.01) return null
          return (
            <div key={e.id} data-entity={e.id} className={`node app-${e.app} ${isOpen ? 'is-open' : ''} ${elementMode === e.id ? 'elements' : ''} ${focused === e.id ? 'focused' : ''} ${selected === e.id ? 'sel' : ''} ${pinned.has(e.id) ? 'pinned' : ''} ${asOf && epiList[clamp(epi!.index, 0, epiList.length - 1)]?.id === e.id ? 'changed-now' : ''}`}
              style={{ transform: `translate(${d.x - ww / 2}px, ${d.y - hh / 2}px)`, width: ww, height: hh, borderRadius: lerp(D / 2, 22, o), zIndex: z, opacity: nodeA, ['--hue' as any]: groupHue(e.id), ['--o' as any]: o }}
              onPointerDown={isOpen ? undefined : onNodeDown(e.id)} onPointerMove={isOpen ? undefined : onNodeMove} onPointerUp={isOpen ? undefined : onNodeUp(e.id)} onDoubleClick={isOpen ? undefined : () => openEntity(e.id)}
              onMouseDown={isOpen ? () => { if (focused !== e.id) setOpen(op => [...op.filter(x => x !== e.id), e.id]); setSelected(e.id) } : undefined}>
              {o < 0.6 && <Blob e={e} k={k} o={o} persona={persona} />}
              {isOpen && o > 0.25 && (
                <div className="win" style={{ opacity: smooth(0.35, 0.9, o) }}>
                  <header className="win-bar" onDoubleClick={() => collapse(e.id)}>
                    <AppIcon app={e.app} size={22} />
                    <b>{e.title}</b><small>{APP_META[e.app].name}{e.subtitle ? ` · ${e.subtitle}` : ''}</small>
                    <span className="grow" />
                    {e.visibleTo.length > 1 && <span className="win-collab" title="Shared"><Avatar who={persona === 'sander' ? 'noor' : 'sander'} size={20} /> shared</span>}
                    {e.app === 'editor' && <button className={elementMode === e.id ? 'on' : ''} onClick={() => { setElementMode(m => (m === e.id ? null : e.id)); pendingFly.current = e.id }} title="Zoom into elements"><ArrowExpand20Regular /> Elements</button>}
                    <button onClick={() => collapse(e.id)} title="Back to blob (Esc)"><Dismiss16Regular /></button>
                  </header>
                  <div className="win-body">
                    {elementMode === e.id ? <ElementView entity={e} host={host} edges={edges} asOf={asOf ?? undefined} /> : <AppSlot e={e} host={host} />}
                  </div>
                </div>
              )}
              {focused === e.id && o > 0.9 && k > 0.4 && !epi && !tiling && elementMode !== e.id && <Rail id={e.id} edges={edges} byId={byId} onGo={(to) => openEntity(to, e.id)} onHover={setHoverEdge} k={k} />}
            </div>
          )
        })}
      </div>

      {junctions.length > 0 && (
        <div className="junctions">
          {junctions.map(j => {
            const isOn = jmenu?.edge === j.edge.id && jmenu.panel === j.panel
            return <button key={j.edge.id + j.panel} className={`jx ${isOn ? 'on' : ''}`} style={{ left: j.x, top: j.y, ['--hue' as any]: groupHue(j.other) }}
              title={`Open “${byId.get(j.other)?.title}” beside`}
              onPointerEnter={() => { clearTimeout(jClose.current); setJmenu({ edge: j.edge.id, panel: j.panel }); setHoverEdge(j.edge.id) }}
              onPointerLeave={() => { jClose.current = window.setTimeout(() => { setJmenu(null); setHoverEdge(null) }, 260) }}>
              <LayoutColumnTwoSplitRight20Regular />
            </button>
          })}
          {jmenu && (() => {
            const j = junctions.find(x => x.edge.id === jmenu.edge && x.panel === jmenu.panel)
            const other = j && byId.get(j.other)
            if (!j || !other) return null
            const opts = tileOptions(panels.tpl, panels.ids)
            const n = opts.length, step = Math.min(0.66, 3.6 / Math.max(1, n - 1)), R = 104
            return (
              <div className="jmenu" style={{ left: j.x, top: j.y, ['--hue' as any]: groupHue(j.other) }}
                onPointerEnter={() => clearTimeout(jClose.current)}
                onPointerLeave={() => { jClose.current = window.setTimeout(() => { setJmenu(null); setHoverEdge(null) }, 260) }}>
                <div className="jring" />
                <button className="jhub" onClick={() => applyTile(opts[0], j.other, panels.ids)} title={opts[0].label}><AppIcon app={other.app} size={22} /></button>
                <div className="jtitle" style={{ transform: `translate(${Math.cos(j.ang + Math.PI) * 46}px, ${Math.sin(j.ang + Math.PI) * 46}px) translate(-50%, -50%)` }}><b>{other.title}</b><small>place beside {panels.ids.length > 1 ? 'your panels' : 'this panel'}</small></div>
                {opts.map((op, i) => {
                  const a = j.ang + (i - (n - 1) / 2) * step
                  return (
                    <button key={op.label} className="jopt" style={{ transform: `translate(${Math.cos(a) * R}px, ${Math.sin(a) * R}px) translate(-50%, -50%)`, animationDelay: `${i * 30}ms` }}
                      onClick={() => applyTile(op, j.other, panels.ids)}>
                      <Mini tpl={op.tpl} slots={op.slots} />
                      <span>{op.label}</span>
                    </button>
                  )
                })}
              </div>
            )
          })()}
        </div>
      )}

      <div className="labels">
        {clusterA > 0.01 && lay.groups.map(g => {
          const p = S(centroid(g.members, disp.current))
          const apps = [...new Set(g.members.map(id => byId.get(id)?.app).filter(Boolean))] as Entity['app'][]
          return (
            <button key={g.id} className="glabel" style={{ left: p.x, top: p.y, opacity: clusterA, ['--hue' as any]: g.hue }} onClick={() => flyRect(bounds(g.members.map(id => lay.pos.get(id)!), 260), 0.9)}>
              <b>{g.title}</b><small>{g.members.length} things</small>
              <span className="gicons">{apps.slice(0, 6).map(a => <AppIcon key={a} app={a} size={18} />)}</span>
            </button>
          )
        })}
        {areaA > 0.01 && (lay.supers.length ? lay.supers : lay.groups).map(g => {
          const p = S(centroid(g.members, disp.current))
          return <button key={g.id} className="alabel" style={{ left: p.x, top: p.y, opacity: areaA, ['--hue' as any]: g.hue }} onClick={() => flyRect(bounds(g.members.map(id => lay.pos.get(id)!), 300), 0.9)}>{g.title}<small>{g.members.length} things</small></button>
        })}
      </div>

      {epi && <Episodic visits={epiList} index={epi.index} byId={byId} cue={epi.cue} persona={persona}
        mode={epi.mode} onMode={m => epiOpen(m)} scope={elementMode ? byId.get(elementMode)?.title : undefined}
        episodes={buildEpisodes(epiList, byId)}
        onPick={i => setEpi(s => s && { ...s, index: i })} onCommit={id => epiCommit(id)} onCancel={epiCancel}
        onCue={cue => setEpi(s => s && { ...s, cue, index: 1e9 })} />}

      <Hud persona={persona} level={level} lens={lens} setLens={setLens} k={k} now={nowIso()}
        onLevel={l => {
          record({ kind: 'zoom' })
          if (l === 'Areas') fly(camFor(bounds([...lay.pos.values()], 600), vp.W, vp.H, 0.95, 0.02, 0.06), 800)
          if (l === 'Clusters') fitAll(800)
          if (l === 'Items') { const p = focused ? lay.pos.get(focused)! : centroid([...lay.pos.keys()], lay.pos); fly(camFor({ x: p.x - 1100, y: p.y - 700, w: 2200, h: 1400 }, vp.W, vp.H), 800) }
          if (l === 'Apps' && (focused ?? selected)) openEntity((focused ?? selected)!)
          if (l === 'Elements') { const t = focused && byId.get(focused)?.app === 'editor' ? focused : visible.find(e => e.app === 'editor')?.id; if (t) { openEntity(t); setElementMode(t); pendingFly.current = t } }
          if (l === 'Recall') epiOpen()
        }}
        onRecall={() => epiOpen()} bg={bg} setBg={setBg} onHelp={() => setHelp(h => !h)} onLogout={onLogout} help={help} openCount={open.length} />

      <div className="toasts">{toasts.map(t => <div key={t.id} className="toast"><LinkMultiple20Regular /> {t.text}{t.undo && <button onClick={() => { t.undo!(); setToasts(x => x.filter(y => y.id !== t.id)) }}>Undo</button>}</div>)}</div>
    </div>
  )
}

function Mini({ tpl, slots }: { tpl: TplId; slots: string[] }) {
  return (
    <span className="mini">
      {TPL[tpl].slots.map(([x, y, w, h], i) => <i key={i} className={slots[i] === NEW ? 'new' : ''} style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }} />)}
    </span>
  )
}

const AppSlot = ({ e, host }: { e: Entity; host: AppHost }) => { const C = APPS[e.app]; return <C entity={e} host={host} /> }

function Blob({ e, k, o, persona }: { e: Entity; k: number; o: number; persona: PersonaId }) {
  const fs = clamp(13 / k, 16, 44)
  const inner = e.app === 'people' ? <Avatar who={e.id} size={92} />
    : ENTITY_PHOTO[e.id] ? <span className="thumb"><Illustration name={ENTITY_PHOTO[e.id]} /></span>
    : e.app === 'image' ? <span className="thumb"><Illustration name={e.data.image} /></span>
    : e.app === 'clip' && e.data.image ? <span className="thumb clipthumb"><Illustration name={e.data.image} /></span>
    : <AppIcon app={e.app} size={58} />
  const touchedByOther = e.visibleTo.length > 1 && e.touches?.some(t => t.who !== persona && !t.who.startsWith('p-'))
  return (
    <div className="blob" style={{ opacity: 1 - o * 1.6 }}>
      <div className="blob-core">{inner}</div>
      {touchedByOther && <span className="blob-collab"><Avatar who={persona === 'sander' ? 'noor' : 'sander'} size={34} /></span>}
      <span className="blob-pin"><Pin16Regular /></span>
      <div className="blob-label" style={{ opacity: smooth(0.21, 0.3, k), fontSize: fs, width: fs * 12, marginLeft: -fs * 6 }}><b>{e.title}</b>{k > 0.5 && e.subtitle && <small>{e.subtitle}</small>}</div>
    </div>
  )
}

function Rail({ id, edges, byId, onGo, onHover, k }: { id: string; edges: Edge[]; byId: Map<string, Entity>; onGo: (id: string) => void; onHover: (edge: string | null) => void; k: number }) {
  const ns = neighbours(id, edges).filter(n => byId.has(n.other)).sort((a, b) => b.edge.weight - a.edge.weight).slice(0, 12)
  const s = clamp(1 / k, 0.6, 2.2)
  return (
    <aside className="rail" style={{ transform: `scale(${s})` }} onPointerDown={e => e.stopPropagation()}>
      <h6>Associations</h6>
      {ns.map(({ edge, other }) => { const o = byId.get(other)!; return <button key={other} onClick={() => { onHover(null); onGo(other) }} onPointerEnter={() => onHover(edge.id)} onPointerLeave={() => onHover(null)}><AppIcon app={o.app} size={20} /><span><b>{o.title}</b><small>{edge.label ?? REASON_LABEL[edge.reason]}{edge.user ? ' · yours' : ''}</small></span></button> })}
      <p>Click a line or press Alt+Shift+Arrow to follow</p>
    </aside>
  )
}

function findScrollable(t: HTMLElement, stop: HTMLElement, dy: number) {
  let n: HTMLElement | null = t
  while (n && n !== stop.parentElement) {
    const st = getComputedStyle(n)
    if (/(auto|scroll)/.test(st.overflowY) && n.scrollHeight > n.clientHeight + 1) {
      if ((dy > 0 && n.scrollTop + n.clientHeight < n.scrollHeight - 1) || (dy < 0 && n.scrollTop > 0)) return n
    }
    n = n.parentElement
  }
  return null
}

