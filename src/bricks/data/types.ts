// Shared data bricks. Every UX variant reads the same world through these types,
// so a new variant only has to decide how to *present* it.

export type PersonaId = 'sander' | 'noor'

export type AppId =
  | 'editor' | 'browser' | 'mail' | 'calendar' | 'image' | 'chat'
  | 'tasks' | 'people' | 'arch' | 'design' | 'map' | 'clip'

export type LinkReason =
  | 'mentions' | 'reply' | 'navigated' | 'copied' | 'pasted' | 'attachment'
  | 'about' | 'shared' | 'person' | 'place' | 'episode' | 'yours'

export interface Link { to: string; reason: LinkReason; label?: string }

/** One moment someone worked on something. Drives the episodic history. */
export interface Touch { who: string; t: string; what: string }

export interface Persona {
  id: PersonaId
  name: string
  short: string
  role: string
  org: string
  city: string
  hue: number
  bio: string
  personId: string
  now: string
}

export interface Area { id: string; persona: PersonaId; title: string; hue: number }
export interface Cluster { id: string; persona: PersonaId; area: string; title: string; hue: number }

export interface Entity {
  id: string
  app: AppId
  title: string
  subtitle?: string
  visibleTo: PersonaId[]
  cluster: Partial<Record<PersonaId, string>>
  links?: Link[]
  people?: string[]
  place?: string
  touches?: Touch[]
  /** When the item came into existence; defaults to its first touch or first revision. */
  created?: string
  // App specific payload; each app brick knows its own shape.
  data?: any
}

// ---- App payloads -------------------------------------------------------

export interface Revision { t: string; by: string; text: string; note?: string }
export interface DocBlock {
  id: string
  type: 'h1' | 'h2' | 'p' | 'quote' | 'list' | 'image'
  revisions: Revision[]
  source?: string        // entity id this block came from (clip, mail, image...)
  image?: string         // image key for image blocks
  comment?: { by: string; t: string; text: string }
}
export interface DocData { blocks: DocBlock[]; words?: number }

export interface MailData {
  from: string; to: string[]; cc?: string[]; date: string; subject: string
  body: string[]; attachments?: string[]; folder?: string
}

export interface ChatMessage { by: string; t: string; text: string; attach?: string }
export interface ChatData { kind: 'channel' | 'dm' | 'group'; members: string[]; messages: ChatMessage[]; topic?: string }

export interface EventData { start: string; end: string; location?: string; color?: string; notes?: string; online?: boolean }

export interface TaskData { list: string; due?: string; done?: boolean; important?: boolean; note?: string; steps?: { text: string; done: boolean }[] }

export interface PersonData { role: string; org: string; email: string; phone?: string; note?: string; hue: number; status?: 'available' | 'busy' | 'away' | 'offline'; location?: string }

export interface PlaceData { address: string; x: number; y: number; note?: string; kind: 'work' | 'home' | 'venue' | 'shop' | 'city' }

export interface PageBlock { type: 'h1' | 'h2' | 'p' | 'link' | 'table' | 'note' | 'hero' | 'cards'; text?: string; to?: string; rows?: string[][]; image?: string; cards?: { title: string; text: string; to?: string }[] }
export interface PageData { url: string; site: string; hue: number; blocks: PageBlock[] }

export interface ImageData { image: string; taken?: string; camera?: string; size?: string; caption?: string }

export interface ClipData { text?: string; image?: string; from: string; into: string[] }

export interface DesignLayer { id: string; name: string; kind: 'text' | 'image' | 'shape' | 'group'; locked?: boolean }
export interface DesignData { format: string; artboards: { id: string; name: string; template: string }[]; layers: DesignLayer[]; comments?: { by: string; t: string; text: string }[] }

export interface ArchData { view: 'plan' | 'section'; level: string; scale: string }
