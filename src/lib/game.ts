export type Mark = '✅' | '🟨' | '❌'
export type Score = { points: number; max: number; mark: Mark }
export type Line = { emoji: string; mark: string; points: number; max: number }
export type Clip = { start: number; end: number }

export type Challenge =
  /** answer y options son IDs de disco de la fuente */
  | { type: 'disc'; answer: number; options: number[] }
  | { type: 'year'; answer: number; margin?: number }
  | { type: 'trackNumber'; answer: number }
  /** IDs de disco, del más viejo al más nuevo */
  | { type: 'arrange'; answer: number[] }
  | { type: 'anotherSong'; answers: string[] }

/** De dónde sale el audio. Para sumar una fuente: agregar su variante acá y resolverla en source.ts */
export type Source = { type: 'itunes'; itunesId: number }

export type Puzzle = {
  number: number
  id: string
  source: Source
  clip?: Clip
  band: string
  song: string
  hints: string[]
  puzzles: Challenge[]
}

export const SONG_POINTS = [5, 3, 2, 1]

export const normalize = (text: string) =>
  text
    .replace(/\s*[([].*?[)\]]/g, '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

export const isSame = (a: string, b: string) => normalize(a) !== '' && normalize(a) === normalize(b)

/** attempt es el índice del intento acertado, o null si no se adivinó */
export const scoreSong = (attempt: number | null) => (attempt === null ? 0 : SONG_POINTS[attempt])

export function scoreYear(guess: number, answer: number, margin = 5): Score & { diff: number } {
  const diff = Math.abs(guess - answer)
  const points = Math.max(0, margin - diff)
  return { points, max: margin, mark: diff === 0 ? '✅' : points ? '🟨' : '❌', diff }
}

export function scoreTrack(guess: number, answer: number): Score {
  const diff = Math.abs(guess - answer)
  if (diff === 0) return { points: 3, max: 3, mark: '✅' }
  if (diff === 1) return { points: 1, max: 3, mark: '🟨' }
  return { points: 0, max: 3, mark: '❌' }
}

export const isOtherSong = (guess: string, valid: string[], current: string) =>
  !isSame(guess, current) && valid.some((song) => isSame(guess, song))

export function shareText(number: number, lines: Line[]) {
  const total = (key: 'points' | 'max') => lines.reduce((sum, line) => sum + line[key], 0)
  return [
    `Pistas #${number} — ${total('points')}/${total('max')}`,
    ...lines.map((line) => `${line.emoji} ${line.mark}`),
  ].join('\n')
}

/** Segundos dentro del preview; sin clip se reproduce entero */
export function resolveClip(clip: Partial<Clip> | undefined, duration: number): Clip {
  const { start = 0, end = duration } = clip ?? {}
  if (!(start >= 0 && start < end && start < duration))
    throw new Error(`clip inválido: ${start}-${end}, el preview dura ${duration.toFixed(1)} s`)
  return { start, end }
}
