import { describe, expect, test } from 'vitest'
import { chord, frequency, NOTES, pitchClass, relative, scoreKey } from './music'

describe('pitchClass', () => {
  test('Do es 0 y sube por semitonos', () => {
    expect(['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'].map(pitchClass)).toEqual([0, 2, 4, 5, 7, 9, 11])
  })
  test('sostenidos y bemoles de la misma nota son lo mismo', () => {
    expect(pitchClass('La#')).toBe(10)
    expect(pitchClass('Sib')).toBe(10)
    expect(pitchClass('Do#')).toBe(pitchClass('Reb'))
    expect(pitchClass('Fa#')).toBe(pitchClass('Solb'))
    expect(pitchClass('Mib')).toBe(pitchClass('Re#'))
  })
  test('acepta los símbolos ♯ y ♭, y no distingue mayúsculas ni tildes', () => {
    expect(pitchClass('Si♭')).toBe(10)
    expect(pitchClass('fa♯')).toBe(6)
    expect(pitchClass('LA')).toBe(9)
  })
  test('una nota que no existe es un error', () => {
    expect(() => pitchClass('Xi')).toThrow()
  })
  test('hay 12 notas, de Do a Si', () => {
    expect(NOTES).toHaveLength(12)
    expect(NOTES[0]).toBe('Do')
    expect(NOTES[10]).toBe('La#/Sib')
    expect(NOTES.map((label) => pitchClass(label.split('/')[0]))).toEqual([...Array(12).keys()])
  })
})

test('frequency: La es 440 y cada semitono multiplica por la raíz doceava de 2', () => {
  expect(frequency(9)).toBeCloseTo(440, 1)
  expect(frequency(0)).toBeCloseTo(261.63, 1)
  expect(frequency(12) / frequency(0)).toBeCloseTo(2, 5)
})

test('chord: tercera mayor o menor y quinta justa sobre la nota', () => {
  expect(chord(0, 'major')).toEqual([0, 4, 7])
  expect(chord(9, 'minor')).toEqual([9, 12, 16])
})

test('relative: el relativo menor de Do mayor es La menor, y al revés', () => {
  expect(relative(0, 'major')).toEqual({ note: 9, mode: 'minor' })
  expect(relative(9, 'minor')).toEqual({ note: 0, mode: 'major' })
})

describe('scoreKey', () => {
  const answer = { note: 9, mode: 'minor' as const }
  test('nota y modo exactos valen todo', () => {
    expect(scoreKey({ note: 9, mode: 'minor' }, answer)).toEqual({ points: 20, max: 20, mark: '✅' })
  })
  test('el relativo (mismas notas) vale todo: Do mayor es La menor y al revés', () => {
    expect(scoreKey({ note: 0, mode: 'major' }, answer)).toEqual({ points: 20, max: 20, mark: '✅' })
    expect(scoreKey({ note: 9, mode: 'minor' }, { note: 0, mode: 'major' })).toEqual({ points: 20, max: 20, mark: '✅' })
  })
  test('la misma nota con el otro modo vale la mitad', () => {
    expect(scoreKey({ note: 9, mode: 'major' }, answer)).toEqual({ points: 10, max: 20, mark: '🟨' })
  })
  test('cualquier otra no suma', () => {
    expect(scoreKey({ note: 10, mode: 'minor' }, answer)).toEqual({ points: 0, max: 20, mark: '❌' })
  })
})
