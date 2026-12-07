/** Fecha (AAAA-MM-DD) a id de puzzle */
export type Schedule = Record<string, string>

/** Día según el reloj del jugador: el puzzle cambia a su medianoche */
export function dateKey(date: Date) {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

/** Número de cada puzzle: su posición en el calendario, empezando en 1. Si se repite, vale el primer lugar. */
export function numbering(schedule: Schedule) {
  const numbers: Record<string, number> = {}
  for (const date of Object.keys(schedule).sort()) numbers[schedule[date]] ??= Object.keys(numbers).length + 1
  return numbers
}

/** El puzzle de hoy o, si no hay, el programado más reciente. Nunca uno futuro. */
export function pickPuzzle<T extends { id: string }>(puzzles: T[], schedule: Schedule, today: string) {
  return Object.keys(schedule)
    .filter((date) => date <= today)
    .sort()
    .reverse()
    .map((date) => puzzles.find((puzzle) => puzzle.id === schedule[date]))
    .find((puzzle) => puzzle !== undefined)
}
