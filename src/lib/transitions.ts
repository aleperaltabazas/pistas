import type { Challenge } from './game'

export type Effect = 'fade' | 'up' | 'down' | 'left' | 'right' | 'zoom-in' | 'zoom-out'

export type ScreenType = 'song' | 'answer' | 'result' | Challenge['type']

/** Desde dónde entra cada pantalla. Para cambiar una transición alcanza con editar esta tabla. */
const EFFECTS: Record<ScreenType, Effect> = {
  song: 'fade',
  answer: 'zoom-in',
  disc: 'right',
  year: 'up',
  trackNumber: 'left',
  arrange: 'down',
  anotherSong: 'zoom-out',
  trivia: 'left',
  singer: 'right',
  firstSong: 'down',
  bpm: 'up',
  verse: 'zoom-in',
  lyrics: 'down',
  sameScale: 'left',
  key: 'up',
  lightning: 'zoom-in',
  result: 'zoom-out',
}

export const effectFor = ({ type }: { type: ScreenType }) => EFFECTS[type]
