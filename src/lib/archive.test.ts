// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest'
import type { Puzzle } from './game'
import { formatDay, pastPuzzles, statusOf } from './archive'
import { FRESH, saveProgress } from './progress'

const make = (number: number, id: string): Puzzle => ({
  id, source: { type: 'itunes', itunesId: number }, band: 'B', song: 'S', hints: ['1', '2', '3'],
  puzzles: [{ type: 'year', answer: 1986 }],
})
const puzzles = [make(1, 'a'), make(2, 'b'), make(3, 'c')]
afterEach(() => localStorage.clear())

test('lista los ya publicados, del más nuevo al más viejo, sin adelantar ninguno', () => {
  const schedule = { '2026-12-06': 'c', '2026-12-04': 'a', '2026-12-05': 'b', '2026-12-03': 'no-existe' }
  expect(pastPuzzles(puzzles, schedule, '2026-12-05').map((e) => [e.date, e.number])).toEqual([
    // la fecha de un puzzle inexistente también ocupa un lugar: otra prueba cuida que no haya
    ['2026-12-05', 3],
    ['2026-12-04', 2],
  ])
})

test('un puzzle repetido en el calendario aparece una sola vez, en su fecha más reciente', () => {
  const list = pastPuzzles(puzzles, { '2026-12-01': 'a', '2026-12-04': 'a' }, '2026-12-05')
  expect(list.map((e) => e.date)).toEqual(['2026-12-04'])
})

test('el estado sale del progreso guardado', () => {
  expect(statusOf(puzzles[0])).toEqual({ type: 'new' })
  saveProgress(puzzles[0], { ...FRESH, slots: [{ type: 'text' }] })
  expect(statusOf(puzzles[0])).toEqual({ type: 'started' })
  saveProgress(puzzles[0], {
    ...FRESH, step: 2,
    lines: [{ emoji: '🎵', mark: '✅', points: 18, max: 20 }, { emoji: '🗓️', mark: '✅', points: 10, max: 10 }],
  })
  expect(statusOf(puzzles[0])).toEqual({ type: 'done', points: 28, max: 30 })
})

test('el último desafío respondido ya cuenta como terminado', () => {
  saveProgress(puzzles[0], {
    ...FRESH, step: 1, feedback: { stamp: '¡Bien!', detail: [] },
    lines: [{ emoji: '🎵', mark: '✅', points: 20, max: 20 }, { emoji: '🗓️', mark: '✅', points: 10, max: 10 }],
  })
  expect(statusOf(puzzles[0]).type).toBe('done')
})

test('formatDay escribe la fecha en castellano', () => {
  expect(formatDay('2026-12-05')).toMatch(/s[áa]b.*5.*dic/i)
})
