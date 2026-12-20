import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { PersonaId } from '../bricks/data/types'

export interface VariantProps { persona: PersonaId; onLogout: () => void }
export interface Variant {
  id: string
  name: string
  tagline: string
  description: string
  hue: number
  component: LazyExoticComponent<ComponentType<VariantProps>>
}

/**
 * UX variants. Each one is a different shell over the same data and app bricks.
 * Add a folder under src/variants/ and register it here to compare designs.
 */
export const VARIANTS: Variant[] = [
  {
    id: 'mycelium',
    name: 'Mycelium',
    tagline: 'Associative canvas · episodic recall',
    description: 'No taskbar, no windows. Work grows as gooey blobs on an infinite canvas, clustered by what belongs together. Zoom is meaning; Ctrl+Space remembers what you did, in order.',
    hue: 168,
    component: lazy(() => import('./mycelium/Mycelium')),
  },
]
