// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { inline, renderPuzzles, renderSchedule } from './format'

const file = (name: string) => readFileSync(new URL(`../../public/${name}`, import.meta.url), 'utf8')

describe('format', () => {
  test('inline deja espacios como el archivo a mano', () => {
    expect(inline({ type: 'disc', answer: 1, options: [1, 2] })).toBe('{ "type": "disc", "answer": 1, "options": [1, 2] }')
  })

  test('inline saca los campos sin valor', () => {
    expect(inline({ type: 'year', answer: 1990, margin: undefined })).toBe('{ "type": "year", "answer": 1990 }')
  })

  test('puzzles.json se escribe igual que está', () => {
    const text = file('puzzles.json')
    expect(renderPuzzles(JSON.parse(text))).toBe(text)
  })

  test('schedule.json se escribe igual que está', () => {
    const text = file('schedule.json')
    expect(renderSchedule(JSON.parse(text))).toBe(text)
  })

  test('el schedule sale ordenado por fecha', () => {
    expect(Object.keys(JSON.parse(renderSchedule({ '2026-02-01': 'b', '2026-01-01': 'a' })))).toEqual(['2026-01-01', '2026-02-01'])
  })
})
