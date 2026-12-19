import { describe, expect, it } from 'vitest'
import { listPuzzles } from './list.ts'

const puzzles = [{ id: 'suelto' }, { id: 'futuro' }, { id: 'pasado' }, { id: 'hoy' }, { id: 'repetido' }]
const schedule = { '2026-01-03': 'futuro', '2026-01-01': 'pasado', '2026-01-02': 'hoy', '2025-12-31': 'repetido', '2026-01-05': 'repetido' }
const ids = (assigned: boolean, past: boolean) => listPuzzles(puzzles, schedule, '2026-01-02', { assigned, past }).map((p) => p.id)

describe('listPuzzles', () => {
  it('ordena por número y deja los sin fecha al final', () => {
    expect(ids(true, true)).toEqual(['repetido', 'pasado', 'hoy', 'futuro', 'suelto'])
  })

  it('sin pasados corta de hoy en adelante; uno repetido cuenta mientras le quede una fecha', () => {
    expect(ids(true, false)).toEqual(['repetido', 'hoy', 'futuro', 'suelto'])
  })

  it('sin asignados quedan solo los que no tienen fecha', () => {
    expect(ids(false, true)).toEqual(['suelto'])
  })
})
