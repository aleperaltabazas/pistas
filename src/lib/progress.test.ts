// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from 'vitest'
import type { Puzzle } from './game'
import { clearProgress, FRESH, loadProgress, saveProgress } from './progress'

const puzzle: Puzzle = {
  number: 1, id: 'a', source: { type: 'itunes', itunesId: 1 }, band: 'B', song: 'S', hints: ['1', '2', '3'],
  puzzles: [{ type: 'year', answer: 1986 }],
}
const advanced = { ...FRESH, step: 1, slots: [{ type: 'miss' as const, guess: 'Signos' }, { type: 'audio' as const }] }

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('progreso', () => {
  test('sin nada guardado arranca de cero', () => {
    expect(loadProgress(puzzle)).toEqual(FRESH)
  })
  test('recupera lo guardado', () => {
    saveProgress(puzzle, advanced)
    expect(loadProgress(puzzle)).toEqual(advanced)
  })
  test('cada puzzle tiene el suyo', () => {
    saveProgress(puzzle, advanced)
    expect(loadProgress({ ...puzzle, id: 'b' })).toEqual(FRESH)
  })
  test('si cambian los desafíos o la canción, lo guardado ya no vale', () => {
    saveProgress(puzzle, advanced)
    expect(loadProgress({ ...puzzle, puzzles: [{ type: 'year', answer: 1990 }] })).toEqual(FRESH)
    expect(loadProgress({ ...puzzle, source: { type: 'itunes', itunesId: 2 } })).toEqual(FRESH)
    expect(loadProgress({ ...puzzle, clips: [{ start: 0, end: 2 }] })).toEqual(FRESH)
  })
  test('corregir un hint no borra el progreso', () => {
    saveProgress(puzzle, advanced)
    expect(loadProgress({ ...puzzle, hints: ['x', 'y', 'z'] })).toEqual(advanced)
  })
  test('datos rotos se ignoran', () => {
    saveProgress(puzzle, advanced)
    const key = localStorage.key(0)!
    for (const broken of ['{', 'null', '{"progress":{}}']) {
      localStorage.setItem(key, broken)
      expect(loadProgress(puzzle)).toEqual(FRESH)
    }
  })
  test('si el navegador no deja usar el almacenamiento, se juega igual', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado') })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado') })
    expect(() => saveProgress(puzzle, advanced)).not.toThrow()
    expect(loadProgress(puzzle)).toEqual(FRESH)
  })
  test('se puede borrar', () => {
    saveProgress(puzzle, advanced)
    clearProgress(puzzle)
    expect(loadProgress(puzzle)).toEqual(FRESH)
  })
})
