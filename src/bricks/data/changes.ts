// The change log behind the "Changes" timeline: what was created, edited, linked, unlinked,
// undone and redone, and when. Derived from the world (touches, document revisions, link
// times) plus whatever happens during the session.

import type { Entity, PersonaId } from './types'
import { createdAt, type Edge } from './graph'

export type ChangeKind = 'created' | 'edited' | 'linked' | 'unlinked' | 'undo' | 'redo' | 'restored'
export interface Change { t: string; kind: ChangeKind; id: string; who: string; what: string; edge?: string; block?: string }

export const CHANGE_LABEL: Record<ChangeKind, string> = {
  created: 'Created', edited: 'Edited', linked: 'Linked', unlinked: 'Unlinked', undo: 'Undo', redo: 'Redo', restored: 'Restored',
}

// A few undo/redo moments from the week, so the history shows them.
const SEEDED: (Change & { visibleTo: PersonaId[] })[] = [
  { t: '2026-12-17T14:12', kind: 'edited', id: 'a-plan', who: 'sander', what: 'Moved the kitchen wall 600 mm east', visibleTo: ['sander'] },
  { t: '2026-12-17T14:14', kind: 'undo', id: 'a-plan', who: 'sander', what: 'Undid: moved the kitchen wall', visibleTo: ['sander'] },
  { t: '2026-12-17T14:31', kind: 'redo', id: 'a-plan', who: 'sander', what: 'Redid: kitchen wall 600 mm east, after all', visibleTo: ['sander'] },
  { t: '2026-12-15T11:40', kind: 'edited', id: 'd-brief', who: 'sander', what: 'Deleted the paragraph about parking', block: 'b2', visibleTo: ['sander'] },
  { t: '2026-12-15T11:41', kind: 'undo', id: 'd-brief', who: 'sander', what: 'Undid: deleted paragraph about parking', block: 'b2', visibleTo: ['sander'] },
  { t: '2026-12-16T10:05', kind: 'edited', id: 'g-brochure', who: 'noor', what: 'Cropped the cover render tighter', visibleTo: ['noor', 'sander'] },
  { t: '2026-12-16T10:07', kind: 'undo', id: 'g-brochure', who: 'noor', what: 'Undid: tighter cover crop', visibleTo: ['noor', 'sander'] },
  { t: '2026-12-16T10:20', kind: 'redo', id: 'g-brochure', who: 'noor', what: 'Redid: tighter cover crop', visibleTo: ['noor', 'sander'] },
]

const VIEWING = /^(opened|viewed|read|looked|checked|visited|joined|watched|kick-off|stand-up|presented|reacted|thanked)/i

export function buildChanges(persona: PersonaId, list: Entity[], edges: Edge[], session: Change[] = []): Change[] {
  const ids = new Set(list.map(e => e.id))
  const byId = new Map(list.map(e => [e.id, e]))
  const out: Change[] = []
  const links = new Map<string, number>()
  for (const e of list) {
    const t0 = createdAt(e)
    const first = (e.touches ?? []).find(t => t.t === t0)
    out.push({ t: t0, kind: 'created', id: e.id, who: first?.who ?? persona, what: `Created “${e.title}”` })
    const revTimes = new Set<string>(e.app === 'editor' ? e.data.blocks.flatMap((b: any) => b.revisions.map((r: any) => r.t)) : [])
    for (const t of e.touches ?? []) if (t.t !== t0 && !revTimes.has(t.t) && !VIEWING.test(t.what)) out.push({ t: t.t, kind: 'edited', id: e.id, who: t.who, what: t.what })
    if (e.app === 'editor') for (const b of e.data.blocks) b.revisions.slice(1).forEach((r: any) => out.push({ t: r.t, kind: 'edited', id: e.id, who: r.by, what: r.note ?? 'Edited a paragraph', block: b.id }))
  }
  for (const ed of edges) {
    if (ed.reason === 'episode' || !ed.t || ed.user) continue
    // links born together with an item are part of its creation; only later links are separate changes
    const ca = byId.get(ed.a), cb = byId.get(ed.b)
    if ((ca && createdAt(ca) === ed.t) || (cb && createdAt(cb) === ed.t)) { if (cb && createdAt(cb) === ed.t) links.set(ed.b, (links.get(ed.b) ?? 0) + 1); else links.set(ed.a, (links.get(ed.a) ?? 0) + 1); continue }
    out.push({ t: ed.t, kind: 'linked', id: ed.b, who: persona, what: `Linked “${byId.get(ed.a)?.title}” ↔ “${byId.get(ed.b)?.title}”`, edge: ed.id })
  }
  for (const c of out) if (c.kind === 'created' && links.get(c.id)) c.what += ` · ${links.get(c.id)} link${links.get(c.id)! > 1 ? 's' : ''}`
  for (const s of SEEDED) if (s.visibleTo.includes(persona) && ids.has(s.id)) out.push(s)
  out.push(...session.filter(s => ids.has(s.id)))
  return out.sort((a, b) => a.t.localeCompare(b.t))
}
