import type { Entity, LinkReason, PersonaId } from '../data/types'

/** What an app may ask of the shell it runs in. Every variant implements this. */
export interface AppHost {
  persona: PersonaId
  entities: Entity[]
  /** Open (or travel to) another entity, optionally recording why. */
  open: (id: string, from?: string, reason?: LinkReason) => void
  related: (id: string) => Entity[]
}

export interface AppProps { entity: Entity; host: AppHost; active?: boolean }
