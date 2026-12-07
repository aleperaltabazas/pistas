import { CHALLENGE_MAX, type Score } from './game'

export type Mode = 'major' | 'minor'
export type Key = { note: number; mode: Mode }

/** Las 12 notas de Do a Si, con las dos formas de nombrar las de en medio */
export const NOTES = ['Do', 'Do#/Reb', 'Re', 'Re#/Mib', 'Mi', 'Fa', 'Fa#/Solb', 'Sol', 'Sol#/Lab', 'La', 'La#/Sib', 'Si']

const BASE: Record<string, number> = { do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 }

/** Número de la nota (Do = 0 … Si = 11) a partir de su nombre: "Sib", "La#", "Fa♯", "Re". */
export function pitchClass(name: string) {
  const match = name.trim().toLowerCase().match(/^(do|re|mi|fa|sol|la|si)([#♯b♭]?)$/)
  if (!match) throw new Error(`nota desconocida: ${name}`)
  const shift = match[2] === '#' || match[2] === '♯' ? 1 : match[2] ? -1 : 0
  return (BASE[match[1]] + shift + 12) % 12
}

/** Frecuencia en Hz de la nota a `semitones` por encima del Do central; el La de arriba es 440 */
export const frequency = (semitones: number) => 440 * 2 ** ((semitones - 9) / 12)

/** Fundamental, tercera y quinta: la tercera dice si el acorde es mayor o menor */
export const chord = (note: number, mode: Mode) => [note, note + (mode === 'major' ? 4 : 3), note + 7]

/** La tonalidad con las mismas notas: Do mayor ↔ La menor */
export const relative = (note: number, mode: Mode): Key =>
  mode === 'major' ? { note: (note + 9) % 12, mode: 'minor' } : { note: (note + 3) % 12, mode: 'major' }

/** La tonalidad y su relativo (mismas notas: Do mayor y La menor) valen todo; la misma nota con otro modo, la mitad */
export function scoreKey(guess: Key, answer: Key): Score {
  const twin = relative(answer.note, answer.mode)
  const is = (key: Key) => guess.note === key.note && guess.mode === key.mode
  const exact = is(answer) || is(twin)
  const points = exact ? CHALLENGE_MAX : guess.note === answer.note ? CHALLENGE_MAX / 2 : 0
  return { points, max: CHALLENGE_MAX, mark: exact ? '✅' : points ? '🟨' : '❌' }
}
