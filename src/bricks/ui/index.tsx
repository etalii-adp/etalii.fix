import type { CSSProperties, ReactNode } from 'react'
import { useState } from 'react'
import { portraitUrl } from './photos'
import {
  DocumentText24Regular, Globe24Regular, Mail24Regular, CalendarLtr24Regular, Image24Regular, Chat24Regular,
  TaskListSquareLtr24Regular, Person24Regular, Building24Regular, PaintBrush24Regular, Location24Regular, Clipboard24Regular,
} from '@fluentui/react-icons'
import type { AppId, Entity } from '../data/types'
import { entities, personas } from '../data/world'

export const APP_META: Record<AppId, { name: string; hue: number; icon: ReactNode; sat?: number; light?: number }> = {
  editor: { name: 'Writer', hue: 214, icon: <DocumentText24Regular /> },
  browser: { name: 'Web page', hue: 199, icon: <Globe24Regular /> },
  mail: { name: 'Mail', hue: 206, icon: <Mail24Regular /> },
  calendar: { name: 'Calendar', hue: 220, icon: <CalendarLtr24Regular /> },
  image: { name: 'Photos', hue: 186, icon: <Image24Regular /> },
  chat: { name: 'Teamspace', hue: 244, icon: <Chat24Regular /> },
  tasks: { name: 'To Do', hue: 226, icon: <TaskListSquareLtr24Regular /> },
  people: { name: 'People', hue: 280, icon: <Person24Regular /> },
  arch: { name: 'Archform', hue: 4, icon: <Building24Regular /> },
  design: { name: 'Canvas Studio', hue: 320, icon: <PaintBrush24Regular /> },
  map: { name: 'Places', hue: 140, icon: <Location24Regular /> },
  clip: { name: 'Clipboard', hue: 48, icon: <Clipboard24Regular /> },
}

export const AppIcon = ({ app, size = 28, style }: { app: AppId; size?: number; style?: CSSProperties }) => {
  const m = APP_META[app]
  return (
    <span className="app-icon" style={{ width: size, height: size, fontSize: size * 0.62, background: `linear-gradient(145deg, hsl(${m.hue} 80% 58%), hsl(${m.hue + 18} 75% 42%))`, ...style }}>
      {m.icon}
    </span>
  )
}

/** Resolve a person reference: persona id ('sander'), person entity ('p-joris') or a free label. */
export function who(ref: string): { name: string; short: string; hue: number; initials: string } {
  const persona = personas.find(p => p.id === ref)
  const ent = entities.find(e => e.id === (persona ? persona.personId : ref))
  const name = persona?.name ?? ent?.title ?? (ref === 'school' ? 'De Watergraaf school' : ref)
  const hue = persona?.hue ?? ent?.data?.hue ?? 210
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase()
  return { name, short: name.split(' ')[0], hue, initials }
}

function Portrait({ refId, size }: { refId: string; size: number }) {
  const url = portraitUrl(refId, size)
  const [ok, setOk] = useState<boolean | null>(null)
  if (!url || ok === false) return null
  return <img className="avatar-photo" src={url} alt="" loading="lazy" draggable={false} onLoad={() => setOk(true)} onError={() => setOk(false)} style={{ opacity: ok ? 1 : 0 }} />
}

export const Avatar = ({ who: ref, size = 28, ring, status }: { who: string; size?: number; ring?: boolean; status?: string }) => {
  const p = who(ref)
  return (
    <span className="avatar" title={p.name} style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(135deg, hsl(${p.hue} 70% 62%), hsl(${p.hue + 30} 65% 45%))`, boxShadow: ring ? `0 0 0 2px var(--ring, #fff), 0 0 0 4px hsl(${p.hue} 70% 60%)` : undefined }}>
      {p.initials}
      <Portrait refId={ref} size={size} />
      {status && <i className={`presence ${status}`} />}
    </span>
  )
}

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const fmt = {
  time: (iso: string) => iso.slice(11, 16),
  day: (iso: string) => DAY[new Date(iso).getDay()],
  dayTime: (iso: string) => `${DAY[new Date(iso).getDay()]} ${iso.slice(11, 16)}`,
  date: (iso: string) => `${DAY[new Date(iso).getDay()]} ${+iso.slice(8, 10)} Dec`,
  partOfDay: (iso: string) => { const h = +iso.slice(11, 13); return h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night' },
}

export const entityById = (id: string, list: Entity[] = entities) => list.find(e => e.id === id)
