import type { Puzzle } from './game'
import { loadProgress } from './progress'
import { numbering, type Schedule } from './schedule'

export type Entry = { date: string; puzzle: Puzzle; number: number }

/** Los puzzles publicados hasta hoy, del más nuevo al más viejo */
export function pastPuzzles(puzzles: Puzzle[], schedule: Schedule, today: string): Entry[] {
  const seen = new Set<string>()
  const numbers = numbering(schedule)
  return Object.keys(schedule)
    .filter((date) => date <= today)
    .sort()
    .reverse()
    .flatMap((date) => {
      const puzzle = puzzles.find((p) => p.id === schedule[date])
      if (!puzzle || seen.has(puzzle.id)) return []
      seen.add(puzzle.id)
      return [{ date, puzzle, number: numbers[puzzle.id] }]
    })
}

export type Status = { type: 'new' } | { type: 'started' } | { type: 'done'; points: number; max: number }

export function statusOf(puzzle: Puzzle): Status {
  const { step, slots, lines } = loadProgress(puzzle)
  // una línea por la canción y una por cada desafío
  if (lines.length > puzzle.puzzles.length || step > puzzle.puzzles.length) {
    const total = (key: 'points' | 'max') => lines.reduce((sum, line) => sum + line[key], 0)
    return { type: 'done', points: total('points'), max: total('max') }
  }
  return step || slots.length || lines.length ? { type: 'started' } : { type: 'new' }
}

export const formatDay = (date: string) =>
  new Date(`${date}T12:00`).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' })
