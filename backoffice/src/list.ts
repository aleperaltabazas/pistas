import { numbering, type Schedule } from '../../src/lib/schedule.ts'

/** La lista lateral: por número de puzzle, con los sin fecha al final */
export function listPuzzles<T extends { id: string }>(puzzles: T[], schedule: Schedule, today: string, show: { assigned: boolean; past: boolean }): T[] {
  const numbers = numbering(schedule)
  const upcoming = new Set(Object.entries(schedule).filter(([day]) => day >= today).map(([, id]) => id))
  return puzzles
    .filter((p) => !numbers[p.id] || (show.assigned && (show.past || upcoming.has(p.id))))
    .sort((a, b) => (numbers[a.id] ?? Infinity) - (numbers[b.id] ?? Infinity) || 0)
}
