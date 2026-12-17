import type { Challenge, Puzzle } from '../../src/lib/game.ts'

export type CatalogAlbum = { itunesId: number; title: string; year: number; songs: string[] }

/** Lo que los editores saben de la canción del puzzle */
export type Context = {
  trackId: number
  band: string
  song: string
  albumId?: number
  year?: number
  trackNumber?: number
  /** Discos de estudio de la banda según el catálogo */
  albums: CatalogAlbum[]
  /** Todas las canciones de la banda según el catálogo */
  songs: string[]
}

export type ChallengeType = Challenge['type']

export const TYPES: { type: ChallengeType; label: string }[] = [
  { type: 'disc', label: 'Adivinar el disco' },
  { type: 'year', label: 'Año' },
  { type: 'trackNumber', label: 'Número de tema' },
  { type: 'arrange', label: 'Ordenar discos' },
  { type: 'anotherSong', label: 'Otra canción del disco' },
  { type: 'firstSong', label: 'Cuál salió primero' },
  { type: 'singer', label: 'Quién canta' },
  { type: 'key', label: 'Tonalidad' },
  { type: 'bpm', label: 'BPM' },
  { type: 'sameScale', label: 'Misma escala' },
  { type: 'lyrics', label: 'Ordenar versos' },
  { type: 'verse', label: 'Completar verso' },
  { type: 'trivia', label: 'Trivia' },
  { type: 'lightning', label: 'Relámpago' },
]

/** Un desafío vacío del tipo pedido, con lo que ya se sabe de la canción */
export function blank(type: ChallengeType, ctx: Context): Challenge {
  const own = ctx.albumId
  const byYear = (ids: number[]) =>
    [...ids].sort((a, b) => (ctx.albums.find((x) => x.itunesId === a)?.year ?? 0) - (ctx.albums.find((x) => x.itunesId === b)?.year ?? 0))
  switch (type) {
    case 'disc':
      return { type, answer: own ?? 0, options: own ? [own] : [] }
    case 'year':
      return { type, answer: ctx.year ?? 0 }
    case 'trackNumber':
      return { type, answer: ctx.trackNumber ?? 0 }
    case 'arrange':
      return { type, answer: byYear(own ? [own] : []) }
    case 'anotherSong':
      return { type, answers: [] }
    case 'key':
      return { type, tonic: 'La', mode: 'minor' }
    case 'sameScale':
      return { type, options: [], answer: [] }
    case 'lyrics':
      return { type, verses: ['', '', ''] }
    case 'verse':
      return { type, before: '', answer: '', after: '' }
    case 'bpm':
      return { type, answer: 120 }
    case 'firstSong':
      return { type }
    case 'singer':
      return { type, answer: '', options: ['', ''] }
    case 'trivia':
      return { type, question: '', options: ['', ''], answer: 0 }
    case 'lightning':
      return { type, questions: Array.from({ length: 3 }, () => ({ question: '', options: ['', ''], answer: 0 })) }
  }
}

export const emptyPuzzle = (): Puzzle => ({
  id: '',
  source: { type: 'itunes', itunesId: 0 },
  clips: Array.from({ length: 4 }, () => ({ start: 0, end: 0 })),
  band: '',
  song: '',
  hints: ['', '', ''],
  puzzles: [],
})
