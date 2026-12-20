// Associative layout for the Mycelium variant.
// A "lens" decides what pulls blobs together: life areas & clusters (default),
// people, places, or time. Associations act as weak springs on top of that.

import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force'
import type { Entity, PersonaId } from '../../bricks/data/types'
import type { Edge } from '../../bricks/data/graph'
import { areas, clusters } from '../../bricks/data/world'

export type Lens = 'areas' | 'people' | 'places' | 'time'
export interface P { x: number; y: number }
export interface Group { id: string; title: string; hue: number; members: string[]; parent?: string }
export interface Layout { pos: Map<string, P>; groupOf: Map<string, string>; groups: Group[]; supers: Group[] }

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967295 }

interface N extends SimulationNodeDatum { id: string; r: number; ax: number; ay: number }

export function layout(persona: PersonaId, list: Entity[], edges: Edge[], lens: Lens, opts: { prev?: Map<string, P>; pinned?: Map<string, P>; big?: Map<string, number>; spawn?: Map<string, P>; anchor?: string } = {}): Layout {
  const groupOf = new Map<string, string>()
  const anchor = new Map<string, P>()
  let groups: Group[] = []
  let supers: Group[] = []

  if (lens === 'areas') {
    const as = areas.filter(a => a.persona === persona)
    const aPos: Record<string, P> = {}
    as.forEach((a, i) => { aPos[a.id] = i === 0 ? { x: -2600, y: 0 } : { x: 3000, y: 300 } })
    const cs = clusters.filter(c => c.persona === persona)
    for (const a of as) {
      const mine = cs.filter(c => c.area === a.id)
      const R = mine.length > 2 ? 1500 : 1050
      mine.forEach((c, i) => {
        const ang = (i / mine.length) * Math.PI * 2 + (a.id.endsWith('work') ? -Math.PI / 2 : Math.PI / 5)
        anchor.set(c.id, { x: aPos[a.id].x + Math.cos(ang) * R, y: aPos[a.id].y + Math.sin(ang) * R * 0.8 })
      })
    }
    groups = cs.map(c => ({ id: c.id, title: c.title, hue: c.hue, members: [], parent: c.area }))
    supers = as.map(a => ({ id: a.id, title: a.title, hue: a.hue, members: [] }))
    for (const e of list) groupOf.set(e.id, e.cluster[persona] ?? cs[0].id)
  } else if (lens === 'people' || lens === 'places') {
    const kind = lens === 'people' ? 'people' : 'map'
    const hubs = list.filter(e => e.app === kind)
    hubs.forEach((h, i) => {
      const ang = (i / hubs.length) * Math.PI * 2
      const R = 1500 + (i % 2) * 500
      anchor.set(h.id, { x: Math.cos(ang) * R * 1.4, y: Math.sin(ang) * R })
      groups.push({ id: h.id, title: h.title, hue: kind === 'people' ? h.data.hue : 140 + i * 25, members: [] })
    })
    anchor.set('none', { x: 0, y: 0 })
    groups.push({ id: 'none', title: lens === 'people' ? 'Not about anyone' : 'Anywhere', hue: 220, members: [] })
    for (const e of list) {
      if (e.app === kind) { groupOf.set(e.id, e.id); continue }
      let best = 'none', bw = 0
      for (const ed of edges) {
        const o = ed.a === e.id ? ed.b : ed.b === e.id ? ed.a : null
        if (o && anchor.has(o) && o !== 'none' && ed.weight + hash(e.id + o) * 0.01 > bw) { bw = ed.weight + hash(e.id + o) * 0.01; best = o }
      }
      groupOf.set(e.id, best)
    }
  } else {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    days.forEach((d, i) => {
      anchor.set(`d${i}`, { x: (i - 3) * 1250, y: 0 })
      groups.push({ id: `d${i}`, title: `${d} ${14 + i} Dec`, hue: 200 + i * 22, members: [] })
    })
    for (const e of list) {
      const t = e.touches?.filter(t => t.who === persona).at(-1)?.t ?? e.data?.start ?? e.data?.date ?? e.data?.due ?? e.data?.taken ?? '2026-12-18T12:00'
      const d = Math.max(0, Math.min(6, +t.slice(8, 10) - 14))
      groupOf.set(e.id, `d${d}`)
    }
  }

  const work = new Set(clusters.filter(c => c.area.endsWith('work')).map(c => c.id))
  const nodes: N[] = list.map(e => {
    const g = groupOf.get(e.id)!
    let a = anchor.get(g) ?? { x: 0, y: 0 }
    if (lens === 'time') a = { x: a.x, y: work.has(e.cluster[persona] ?? '') ? -700 : 700 }
    const prev = opts.pinned?.get(e.id) ?? opts.prev?.get(e.id) ?? opts.spawn?.get(e.id)
    const h = hash(e.id) * Math.PI * 2
    const n: N = { id: e.id, r: opts.big?.get(e.id) ?? 150, ax: a.x, ay: a.y, x: prev ? prev.x : a.x + Math.cos(h) * 260, y: prev ? prev.y : a.y + Math.sin(h) * 260 }
    const pin = opts.pinned?.get(e.id)
    if (pin) { n.fx = pin.x; n.fy = pin.y }
    if (opts.anchor === e.id && prev) { n.fx = prev.x; n.fy = prev.y }
    return n
  })
  const byId = new Map(nodes.map(n => [n.id, n]))
  const links = edges.filter(e => byId.has(e.a) && byId.has(e.b) && e.reason !== 'episode').map(e => ({ source: e.a, target: e.b, w: e.weight }))

  const warm = !!opts.prev?.size
  const sim = forceSimulation(nodes)
    .force('x', forceX<N>(d => d.ax).strength(lens === 'time' ? 0.12 : 0.07))
    .force('y', forceY<N>(d => d.ay).strength(lens === 'time' ? 0.1 : 0.07))
    .force('charge', forceManyBody<N>().strength(-260).distanceMax(900))
    .force('link', forceLink<N, any>(links).id(d => d.id).distance(320).strength(l => 0.025 * l.w))
    .force('collide', forceCollide<N>(d => d.r).strength(0.9).iterations(2))
    .stop()
  if (warm) sim.alpha(0.45)
  const ticks = warm ? 160 : 420
  for (let i = 0; i < ticks; i++) sim.tick()

  const pos = new Map<string, P>(nodes.map(n => [n.id, { x: n.x!, y: n.y! }]))
  for (const [id, g] of groupOf) groups.find(x => x.id === g)?.members.push(id)
  groups = groups.filter(g => g.members.length)
  for (const s of supers) s.members = groups.filter(g => g.parent === s.id).flatMap(g => g.members)
  return { pos, groupOf, groups, supers }
}

export function centroid(ids: string[], pos: Map<string, P>): P {
  let x = 0, y = 0, n = 0
  for (const id of ids) { const p = pos.get(id); if (p) { x += p.x; y += p.y; n++ } }
  return n ? { x: x / n, y: y / n } : { x: 0, y: 0 }
}

export function bounds(ps: P[], pad = 0) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of ps) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y) }
  return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 }
}
