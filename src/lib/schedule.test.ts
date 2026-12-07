import { describe, expect, test } from 'vitest'
import puzzles from '../../public/puzzles.json'
import schedule from '../../public/schedule.json'
import { dateKey, numbering, pickPuzzle } from './schedule'

const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
const plan = { '2026-12-05': 'b', '2026-12-04': 'a', '2026-12-10': 'c' }

test('dateKey usa la fecha local del jugador', () => {
  expect(dateKey(new Date(2026, 0, 3, 23, 59))).toBe('2026-01-03')
  expect(dateKey(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31')
})

describe('pickPuzzle', () => {
  test('el programado para hoy', () => {
    expect(pickPuzzle(list, plan, '2026-12-05')).toEqual({ id: 'b' })
  })
  test('si hoy no hay ninguno, el último anterior', () => {
    expect(pickPuzzle(list, plan, '2026-12-09')).toEqual({ id: 'b' })
    expect(pickPuzzle(list, plan, '2027-03-01')).toEqual({ id: 'c' })
  })
  test('nunca adelanta uno futuro', () => {
    expect(pickPuzzle(list, plan, '2026-12-03')).toBeUndefined()
  })
  test('saltea una fecha que apunta a un puzzle que no existe', () => {
    expect(pickPuzzle(list, { ...plan, '2026-12-06': 'zzz' }, '2026-12-06')).toEqual({ id: 'b' })
  })
})

describe('numbering', () => {
  test('el número es la posición en el calendario, no el orden del archivo', () => {
    expect(numbering(plan)).toEqual({ a: 1, b: 2, c: 3 })
    expect(numbering({ '2026-12-01': 'c', '2026-12-02': 'a' })).toEqual({ c: 1, a: 2 })
  })
  test('un puzzle repetido conserva su primer lugar y no corre a los demás', () => {
    expect(numbering({ '2026-12-01': 'a', '2026-12-02': 'b', '2026-12-03': 'a', '2026-12-04': 'c' })).toEqual({ a: 1, b: 2, c: 3 })
  })
  test('mover una fecha renumera', () => {
    expect(numbering({ ...plan, '2026-12-03': 'c' })).toEqual({ c: 1, a: 2, b: 3 })
  })
})

test('el schedule publicado solo usa fechas válidas y puzzles que existen', () => {
  const ids = puzzles.map((p) => p.id)
  expect(new Set(ids).size).toBe(ids.length)
  for (const [date, id] of Object.entries(schedule)) {
    expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(dateKey(new Date(`${date}T12:00`))).toBe(date)
    expect(ids).toContain(id)
  }
})

test('cada puzzle publicado tiene sus 4 clips y 3 hints', () => {
  for (const puzzle of puzzles) {
    expect(puzzle.clips).toHaveLength(4)
    expect(puzzle.hints).toHaveLength(3)
    for (const { start, end } of puzzle.clips) {
      expect(start).toBeGreaterThanOrEqual(0)
      expect(end).toBeGreaterThan(start)
      expect(end).toBeLessThanOrEqual(30)
    }
  }
})
