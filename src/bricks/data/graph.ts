// Turns the world into a per-persona associative graph and an episodic history.
// Associations are automatic (mentions, people, places, clipboard, navigation,
// shared work, same episode) and can be overridden by the user (add / remove).

import type { Entity, LinkReason, PersonaId, Touch } from './types'
import { entities as seed, personaById } from './world'

export interface Edge { id: string; a: string; b: string; reason: LinkReason; label?: string; weight: number; user?: boolean; /** when the link came into existence */ t?: string }

const WEEK_START = '2026-12-14T07:00'
/** When an item was created: explicit, else its first touch or document revision. */
export function createdAt(e: Entity): string {
  if (e.created) return e.created
  const ts: string[] = (e.touches ?? []).map(t => t.t)
  if (e.app === 'editor') e.data?.blocks?.forEach((b: any) => b.revisions?.[0] && ts.push(b.revisions[0].t))
  return ts.sort()[0] ?? WEEK_START
}
export interface Visit { t: string; id: string; what: string; who: string }

export const edgeKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)

const REASON_WEIGHT: Record<LinkReason, number> = {
  copied: 1, pasted: 1, navigated: 1, attachment: 0.9, reply: 0.9, about: 0.8, mentions: 0.7,
  shared: 0.6, person: 0.5, place: 0.45, episode: 0.3, yours: 1,
}

export const REASON_LABEL: Record<LinkReason, string> = {
  copied: 'copied from', pasted: 'pasted into', navigated: 'navigated to', attachment: 'attached', reply: 'reply to',
  about: 'about', mentions: 'mentions', shared: 'shared with', person: 'with', place: 'at', episode: 'same moment', yours: 'linked by you',
}

export function visibleEntities(persona: PersonaId, all: Entity[] = seed) {
  const selfId = personaById(persona).personId
  return all.filter(e => e.visibleTo.includes(persona) && e.id !== selfId)
}

export interface Overrides { added: Edge[]; removed: Set<string> }

export function buildEdges(persona: PersonaId, list: Entity[], overrides?: Overrides): Edge[] {
  const ids = new Set(list.map(e => e.id))
  const edges = new Map<string, Edge>()
  const created = new Map(list.map(e => [e.id, createdAt(e)]))
  const add = (a: string, b: string, reason: LinkReason, label?: string, t0?: string) => {
    if (a === b || !ids.has(a) || !ids.has(b)) return
    const k = edgeKey(a, b)
    const w = REASON_WEIGHT[reason]
    const cur = edges.get(k)
    const ca = created.get(a)!, cb = created.get(b)!
    const t = t0 ?? (ca > cb ? ca : cb) // a link exists once both ends exist
    if (!cur || cur.weight < w) edges.set(k, { id: k, a, b, reason, label, weight: Math.max(w, cur?.weight ?? 0), t: cur?.t && cur.t < t ? cur.t : t })
  }
  for (const e of list) {
    e.links?.forEach(l => add(e.id, l.to, l.reason, l.label))
    e.people?.forEach(p => add(e.id, p, 'person'))
    if (e.place) add(e.id, e.place, 'place')
    if (e.app === 'mail') { const d = e.data; add(e.id, d.from, 'person'); d.to.forEach((p: string) => add(e.id, p, 'person')) }
    if (e.app === 'chat') e.data.messages.forEach((m: any) => m.attach && add(e.id, m.attach, 'attachment'))
    if (e.app === 'editor') e.data.blocks.forEach((b: any) => b.source && add(e.id, b.source, b.source.startsWith('cl-') ? 'pasted' : 'mentions'))
  }
  // Episodes: things touched right after each other (within 40 min) belong together.
  const h = history(persona, list)
  for (let i = 1; i < h.length; i++) {
    const dt = (+new Date(h[i].t) - +new Date(h[i - 1].t)) / 60000
    if (dt <= 40 && h[i].id !== h[i - 1].id && !edges.has(edgeKey(h[i].id, h[i - 1].id))) add(h[i - 1].id, h[i].id, 'episode', undefined, h[i].t)
  }
  overrides?.added.forEach(e => edges.set(e.id, e))
  overrides?.removed.forEach(k => edges.delete(k))
  return [...edges.values()]
}

/** Everything this persona touched, oldest first. */
export function history(persona: PersonaId, list: Entity[]): Visit[] {
  const out: Visit[] = []
  for (const e of list) (e.touches ?? []).forEach((t: Touch) => { if (t.who === persona) out.push({ t: t.t, id: e.id, what: t.what, who: t.who }) })
  return out.sort((a, b) => a.t.localeCompare(b.t))
}

/** Collaboration traces: what other people did on things this persona can see. */
export function othersActivity(persona: PersonaId, list: Entity[]) {
  const out: Visit[] = []
  for (const e of list) (e.touches ?? []).forEach(t => { if (t.who !== persona) out.push({ t: t.t, id: e.id, what: t.what, who: t.who }) })
  return out.sort((a, b) => b.t.localeCompare(a.t))
}

export function neighbours(id: string, edges: Edge[]) {
  return edges.filter(e => e.a === id || e.b === id).map(e => ({ edge: e, other: e.a === id ? e.b : e.a }))
}
