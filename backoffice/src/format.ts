// sin importar de src/: el servidor (Node) también carga este archivo
type Puzzle = { puzzles: unknown[]; [field: string]: unknown }
type Schedule = Record<string, string>

/** JSON en una línea con el estilo del archivo escrito a mano: `{ "a": 1, "b": [1, 2] }` */
export function inline(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(inline).join(', ')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined)
    return entries.length ? `{ ${entries.map(([k, v]) => `${JSON.stringify(k)}: ${inline(v)}`).join(', ')} }` : '{}'
  }
  return JSON.stringify(value)
}

/** Un campo por línea y un desafío por línea, igual que puzzles.json: los cambios dejan diffs chicos en git */
export function renderPuzzles(puzzles: Puzzle[]): string {
  const render = (puzzle: Puzzle) => {
    const fields = Object.entries(puzzle)
      .filter(([key, value]) => key !== 'puzzles' && value !== undefined)
      .map(([key, value]) => `    ${JSON.stringify(key)}: ${inline(value)}`)
    const challenges = puzzle.puzzles.map((challenge) => `      ${inline(challenge)}`).join(',\n')
    fields.push(`    "puzzles": [\n${challenges}\n    ]`)
    return `  {\n${fields.join(',\n')}\n  }`
  }
  return `[\n${puzzles.map(render).join(',\n')}\n]\n`
}

/** Ordenado por fecha, como lo deja armar-puzzle */
export const renderSchedule = (schedule: Schedule) =>
  JSON.stringify(Object.fromEntries(Object.entries(schedule).sort(([a], [b]) => (a < b ? -1 : 1))), null, 2) + '\n'
