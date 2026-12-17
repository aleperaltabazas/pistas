import { shuffle } from './order'
import { strong, type Rich } from './text'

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
  /** Tonalidad de la canción: `tonic` es una nota ("La", "Sib", "Fa#") y `mode` mayor o menor */
  | { type: 'key'; tonic: string; mode: 'major' | 'minor' }
  /** options y answer son IDs de canción de iTunes (trackId), sin la que se juega, que va de referencia: answer son las de su misma escala */
  | { type: 'sameScale'; options: number[]; answer: number[] }
  /** Versos consecutivos, en el orden correcto; lo que va entre [corchetes] se muestra borroso. Se presentan desordenados */
  | { type: 'lyrics'; verses: string[] }
  /** Un verso con una palabra tapada: `before` y `after` rodean el hueco (cualquiera puede ser vacío) */
  | { type: 'verse'; before: string; answer: string; after: string }
  /** Pulsos por minuto de la canción; margin es cuántos BPM pasada la tolerancia llega a 0 */
  | { type: 'bpm'; answer: number; margin?: number }
  /** Cuál de dos canciones de la banda salió primero; los años salen del catálogo. Sin `songs` se sortean */
  | { type: 'firstSong'; songs?: [string, string] }
  /** answer es una de las options: quién canta la canción del puzzle */
  | { type: 'singer'; answer: string; options: string[] }
  /** question admite Markdown dentro de la línea; answer es la posición en options; note aclara después */
  | { type: 'trivia'; question: string; options: string[]; answer: number; note?: string }
  /** Preguntas binarias contestadas contra reloj: LIGHTNING_SECONDS cada una, igual para todos los relámpagos */
  | { type: 'lightning'; questions: LightningQuestion[] }

export type LightningQuestion = { question: string; options: [string, string]; answer: 0 | 1 }

/** De dónde sale el audio. Para sumar una fuente: agregar su variante acá y resolverla en source.ts */
export type Source = { type: 'itunes'; itunesId: number }

export type Puzzle = {
  id: string
  source: Source
  /** El primero suena de entrada; los demás se piden como pista, en orden */
  clips?: Clip[]
  band: string
  song: string
  hints: string[]
  puzzles: Challenge[]
  /** Trivia de nicho que solo se juega si se llegó al máximo en todo lo anterior; no suma puntos */
  bonus?: Extract<Challenge, { type: 'trivia' }>
}

/** En qué se gastó cada oportunidad: pedir una pista de texto, pedir un clip o arriesgar y errar */
export type Slot = { type: 'text' } | { type: 'audio' } /** band: la banda arriesgada era la correcta */
  | { type: 'miss'; guess: string; band?: boolean }

export const SONG_MAX = 40
/** Lo máximo que suma cada desafío de la segunda fase */
export const CHALLENGE_MAX = 20
/** Oportunidades antes del intento final */
export const SLOT_COUNT = 3
/** Pedir la banda no ocupa lugar: resta la mitad del máximo y se habilita al gastar estas oportunidades */
export const BAND_COST = SONG_MAX / 2
export const BAND_UNLOCK = 2
export const BAND_EMOJI = '🎸'
export const SLOT_COST: Record<Slot['type'], number> = { miss: 1, text: 2, audio: 5 }
export const SLOT_EMOJI: Record<Slot['type'], string> = { miss: '❌', text: '📝', audio: '🔊' }

/** Segundos para cada pregunta del relámpago: el mismo en todos */
export const LIGHTNING_SECONDS = 8
/** Cuánto se ve si estuvo bien o mal antes de pasar a la siguiente */
export const LIGHTNING_PAUSE_MS = 700
export const BONUS_EMOJI = '⭐'

export const BAND_HIT_EMOJI = '🟨'
/** Un error con la banda correcta se marca en amarillo */
export const slotEmoji = (slot: Slot) => (slot.type === 'miss' && slot.band ? BAND_HIT_EMOJI : SLOT_EMOJI[slot.type])

export const normalize = (text: string) =>
  text
    .replace(/\s*[([].*?[)\]]/g, '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

export const isSame = (a: string, b: string) => normalize(a) !== '' && normalize(a) === normalize(b)

/** Lo que suma la canción si se la acierta ahora */
// el peor caso (3 clips y la banda) cuesta 35 de 40: acertar siempre suma algo
export const songValue = (slots: Slot[], bandAsked = false) =>
  slots.reduce((points, slot) => points - SLOT_COST[slot.type], SONG_MAX) - (bandAsked ? BAND_COST : 0)

export const songLine = (slots: Slot[], guessed: boolean, bandAsked = false): Line => ({
  emoji: '🎵',
  mark: slots.map(slotEmoji).join('') + (bandAsked ? BAND_EMOJI : '') + (guessed ? '✅' : '❌'),
  points: guessed ? songValue(slots, bandAsked) : 0,
  max: SONG_MAX,
})

export function scoreYear(guess: number, answer: number, margin = 5): Score & { diff: number } {
  const diff = Math.abs(guess - answer)
  // el puntaje baja parejo hasta llegar a 0 en el margen
  const points = Math.round((CHALLENGE_MAX * Math.max(0, margin - diff)) / margin)
  return { points, max: CHALLENGE_MAX, mark: diff === 0 ? '✅' : points ? '🟨' : '❌', diff }
}

/** Rango del slider de BPM */
export const BPM_MIN = 40
export const BPM_MAX = 220

/** Hasta cuántos BPM de diferencia se da por exacto: nadie acierta el valor justo de oído */
export const BPM_TOLERANCE = 3

/**
 * Hasta la tolerancia vale todo; después baja en parábola: rápido al principio y con cola larga, hasta 0 a `margin` BPM
 * de diferencia (30 por defecto)
 */
export function scoreBpm(guess: number, answer: number, margin = 30): Score & { diff: number } {
  const diff = Math.abs(guess - answer)
  const left = Math.max(0, 1 - Math.max(0, diff - BPM_TOLERANCE) / (margin - BPM_TOLERANCE))
  const points = Math.round(CHALLENGE_MAX * left ** 2)
  return { points, max: CHALLENGE_MAX, mark: diff <= BPM_TOLERANCE ? '✅' : points ? '🟨' : '❌', diff }
}

export type VersePart = { text: string; blurred: boolean }

/** Lo que va entre corchetes se muestra borroso: "Tus ropas [caen lentamente]". Un corchete sin cierre queda como texto. */
export function parseVerse(verse: string): VersePart[] {
  const parts: VersePart[] = []
  let last = 0
  for (const match of verse.matchAll(/\[([^\]]*)\]/g)) {
    if (match.index > last) parts.push({ text: verse.slice(last, match.index), blurred: false })
    parts.push({ text: match[1], blurred: true })
    last = match.index + match[0].length
  }
  if (last < verse.length) parts.push({ text: verse.slice(last), blurred: false })
  return parts
}

/** El verso sin las marcas de lo borroso */
export const plainVerse = (verse: string) => parseVerse(verse).map((part) => part.text).join('')

/** Cada verso en su lugar vale lo mismo; versos iguales (un estribillo) se pueden intercambiar */
export function scoreLyrics(order: string[], verses: string[]): Score {
  const right = verses.filter((verse, i) => plainVerse(verse) === plainVerse(order[i])).length
  const points = Math.round((CHALLENGE_MAX * right) / verses.length)
  return { points, max: CHALLENGE_MAX, mark: right === verses.length ? '✅' : points ? '🟨' : '❌' }
}

/** Cada disco en su lugar vale lo mismo */
export function scoreArrange(order: number[], answer: number[]): Score {
  const right = answer.filter((id, i) => order[i] === id).length
  const points = Math.round((CHALLENGE_MAX * right) / answer.length)
  return { points, max: CHALLENGE_MAX, mark: right === answer.length ? '✅' : points ? '🟨' : '❌' }
}

/** Cada correcta elegida suma su parte y cada elegida de más resta una; no baja de 0 */
export function scoreSameScale(picked: number[], answer: number[]): Score {
  const hits = picked.filter((id) => answer.includes(id)).length
  const wrong = picked.length - hits
  const points = Math.round((CHALLENGE_MAX * Math.max(0, hits - wrong)) / answer.length)
  return { points, max: CHALLENGE_MAX, mark: hits === answer.length && !wrong ? '✅' : points ? '🟨' : '❌' }
}

/** Cada pregunta vale lo mismo; las que se pasan de tiempo cuentan como error */
export function scoreLightning(hits: number, total: number): Score {
  const points = Math.round((CHALLENGE_MAX * hits) / total)
  return { points, max: CHALLENGE_MAX, mark: hits === total ? '✅' : points ? '🟨' : '❌' }
}

/** Todo lo jugado hasta ahora valió su máximo: habilita la fase extra */
export const isPerfect = (lines: Line[]) => lines.length > 0 && lines.every((line) => line.points === line.max)

export function scoreTrack(guess: number, answer: number): Score {
  const diff = Math.abs(guess - answer)
  const max = CHALLENGE_MAX
  if (diff === 0) return { points: max, max, mark: '✅' }
  if (diff === 1) return { points: max / 2, max, mark: '🟨' }
  return { points: 0, max, mark: '❌' }
}

export const isOtherSong = (guess: string, valid: string[], current: string) =>
  !isSame(guess, current) && valid.some((song) => isSame(guess, song))

/** Títulos al azar de un disco para mostrar como ejemplo, salteando los que ya se nombraron */
export function pickSongs(songs: string[], skip: string[], count = 3) {
  const unique = new Map(
    songs.filter((song) => !skip.some((other) => isSame(song, other)))
      .map((song) => [normalize(song), song.replace(/\s*[([].*?[)\]]/g, '').trim() || song]),
  )
  return shuffle([...unique.values()]).slice(0, count)
}

export function sameAlbumDetail(songs: string[]): Rich {
  if (!songs.length) return ['No hay otras canciones para mostrar de ese disco.']
  const list = songs.flatMap((song, i) => [i === 0 ? '' : i === songs.length - 1 ? ' y ' : ', ', strong(song)])
  return [songs.length === 1 ? 'En el mismo disco estaba ' : 'En el mismo disco estaban ', ...list.filter((part) => part !== ''), '.']
}

export function shareText(number: number | undefined, lines: Line[], url: string) {
  const total = (key: 'points' | 'max') => lines.reduce((sum, line) => sum + line[key], 0)
  return [
    `Pistas${number ? ` #${number}` : ''} — ${total('points')}/${total('max')}`,
    ...lines.map((line) => `${line.emoji} ${line.mark}`),
    '',
    url,
  ].join('\n')
}

/** Segundos dentro del preview; sin clips se reproduce entero */
export function resolveClips(clips: Clip[] | undefined, duration: number): Clip[] {
  if (!clips?.length) return [{ start: 0, end: duration }]
  return clips.map(({ start, end }, i) => {
    if (!(start >= 0 && start < end && start < duration))
      throw new Error(`clip ${i + 1} inválido: ${start}-${end}, el preview dura ${duration.toFixed(1)} s`)
    return { start, end }
  })
}
