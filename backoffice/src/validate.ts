import { BPM_MAX, BPM_MIN, type Challenge, type Puzzle } from '../../src/lib/game.ts'

export const PREVIEW_SECONDS = 30
export const CLIP_COUNT = 4
export const HINT_COUNT = 3
export const CHALLENGE_COUNT = 3

const NOTE = /^(do|re|mi|fa|sol|la|si)[#♯b♭]?$/i
const filled = (text: unknown): text is string => typeof text === 'string' && text.trim() !== ''

const kebab = (text: string) =>
  text.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\x20-\x7e]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

/** Mismo patrón que armar-puzzle: canción-banda, sin guiones en la banda */
export const makeId = (song: string, band: string) => `${kebab(song)}-${kebab(band).replace(/-/g, '')}`

/** Errores de un desafío con las mismas reglas que lee la app; vacío si sirve */
export function challengeErrors(c: Challenge, trackId?: number): string[] {
  switch (c.type) {
    case 'disc':
      return [
        ...(c.options.length < 2 ? ['elegí al menos 2 discos'] : []),
        ...(!c.options.includes(c.answer) ? ['la respuesta tiene que estar entre las opciones'] : []),
      ]
    case 'year':
      return Number.isInteger(c.answer) && c.answer > 1900 ? [] : ['falta el año']
    case 'trackNumber':
      return Number.isInteger(c.answer) && c.answer >= 1 ? [] : ['falta el número de tema']
    case 'arrange':
      return c.answer.length >= 2 ? [] : ['elegí al menos 2 discos']
    case 'anotherSong':
      return []
    case 'key':
      return NOTE.test(c.tonic.trim()) && (c.mode === 'major' || c.mode === 'minor') ? [] : ['falta la nota']
    case 'sameScale':
      return [
        ...(!c.answer.length ? ['marcá al menos una correcta'] : []),
        ...(!c.answer.every((id) => c.options.includes(id)) ? ['las correctas tienen que ser opciones'] : []),
        ...(c.answer.length === c.options.length ? ['falta alguna incorrecta'] : []),
        ...(trackId !== undefined && c.options.includes(trackId) ? ['la canción del puzzle va de referencia: no puede ser opción'] : []),
      ]
    case 'lyrics':
      return c.verses.length >= 3 && c.verses.every(filled) ? [] : ['hacen falta al menos 3 versos con texto']
    case 'verse':
      return filled(c.answer) && c.answer.trim().split(/\s+/).length === 1 && (filled(c.before) || filled(c.after))
        ? []
        : ['hace falta una sola palabra de respuesta y algo de verso alrededor']
    case 'bpm':
      return Number.isInteger(c.answer) && c.answer >= BPM_MIN && c.answer <= BPM_MAX ? [] : [`BPM entre ${BPM_MIN} y ${BPM_MAX}`]
    case 'firstSong':
      return !c.songs || (c.songs.length === 2 && c.songs.every(filled)) ? [] : ['songs son exactamente 2 canciones, o ninguna']
    case 'singer':
      return c.options.length >= 2 && c.options.every(filled) && c.options.includes(c.answer)
        ? []
        : ['hacen falta al menos 2 nombres y la respuesta entre ellos']
    case 'trivia':
      return [
        ...(!filled(c.question) ? ['falta la pregunta'] : []),
        ...(c.options.length < 2 || !c.options.every(filled) ? ['hacen falta al menos 2 opciones con texto'] : []),
        ...(!(c.answer >= 0 && c.answer < c.options.length) ? ['marcá la respuesta'] : []),
      ]
    case 'lightning': {
      const ok = c.questions.every((q) => filled(q.question) && q.options.every(filled))
      return [
        ...(c.questions.length < 3 || c.questions.length > 5 ? ['son entre 3 y 5 preguntas'] : []),
        ...(!ok ? ['cada pregunta lleva texto y dos opciones'] : []),
      ]
    }
  }
}

/** Todo lo que impide guardar el puzzle; vacío si está listo */
export function puzzleErrors(puzzle: Puzzle, others: Puzzle[]): string[] {
  const errors: string[] = []
  if (!filled(puzzle.id)) errors.push('falta el id')
  else if (others.some((other) => other.id === puzzle.id)) errors.push(`ya hay un puzzle con el id ${puzzle.id}`)
  if (!(puzzle.source.itunesId > 0)) errors.push('elegí una canción')
  if (!filled(puzzle.band) || !filled(puzzle.song)) errors.push('faltan la banda y la canción')
  const clips = puzzle.clips ?? []
  if (clips.length !== CLIP_COUNT) errors.push(`hacen falta ${CLIP_COUNT} clips`)
  clips.forEach(({ start, end }, i) => {
    if (!(start >= 0 && start < end && end <= PREVIEW_SECONDS))
      errors.push(`clip ${i + 1}: inicio y fin entre 0 y ${PREVIEW_SECONDS} s, con el inicio antes del fin`)
  })
  if (puzzle.hints.length !== HINT_COUNT || !puzzle.hints.every(filled)) errors.push(`hacen falta ${HINT_COUNT} hints con texto`)
  if (puzzle.puzzles.length !== CHALLENGE_COUNT) errors.push(`hacen falta ${CHALLENGE_COUNT} desafíos`)
  puzzle.puzzles.forEach((c, i) => challengeErrors(c, puzzle.source.itunesId).forEach((e) => errors.push(`desafío ${i + 1} (${c.type}): ${e}`)))
  if (puzzle.bonus) challengeErrors(puzzle.bonus).forEach((e) => errors.push(`extra: ${e}`))
  return errors
}
