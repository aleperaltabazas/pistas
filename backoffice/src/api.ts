import type { Catalog } from '../../src/lib/catalog'
import type { Puzzle } from '../../src/lib/game'
import type { Schedule } from '../../src/lib/schedule'

const headers = { 'X-Backoffice': '1', 'Content-Type': 'application/json' }

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers })
  if (!response.ok) throw new Error(`${response.status} ${url}: ${await response.text()}`)
  return response.json()
}

export const loadPuzzles = () => call<Puzzle[]>('/api/puzzles')
export const loadSchedule = () => call<Schedule>('/api/schedule')
export const loadCatalog = () => call<Catalog>('/catalog.json')
export const savePuzzles = (puzzles: Puzzle[]) => call('/api/puzzles', { method: 'PUT', body: JSON.stringify(puzzles) })
export const saveSchedule = (schedule: Schedule) => call('/api/schedule', { method: 'PUT', body: JSON.stringify(schedule) })
