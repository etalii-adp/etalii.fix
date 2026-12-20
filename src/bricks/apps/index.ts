import type { ComponentType } from 'react'
import type { AppId } from '../data/types'
import type { AppProps } from './types'
import { Editor } from './Editor'
import { Mail } from './Mail'
import { Chat } from './Chat'
import { Calendar } from './Calendar'
import { Tasks } from './Tasks'
import { People } from './People'
import { Places } from './Places'
import { Photos } from './Photos'
import { Browser } from './Browser'
import { Clip } from './Clip'
import { Arch } from './Arch'
import { Design } from './Design'

/** The app bricks. Variants look up a component by an entity's app id. */
export const APPS: Record<AppId, ComponentType<AppProps>> = {
  editor: Editor, mail: Mail, chat: Chat, calendar: Calendar, tasks: Tasks, people: People,
  map: Places, image: Photos, browser: Browser, clip: Clip, arch: Arch, design: Design,
}

/** Preferred window size (world units) per app when opened. */
export const APP_SIZE: Record<AppId, [number, number]> = {
  editor: [1180, 800], mail: [1280, 780], chat: [1120, 760], calendar: [1240, 800], tasks: [1080, 680], people: [900, 680],
  map: [1120, 720], image: [1040, 720], browser: [980, 760], clip: [720, 460], arch: [1280, 820], design: [1320, 820],
}

export type { AppProps, AppHost } from './types'
