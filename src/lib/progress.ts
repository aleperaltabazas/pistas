import type { Line, Puzzle } from './game'

export type Feedback = { stamp: string; detail: string }

export type Progress = {
  /** 0: canción; 1..n: desafíos; n+1: resultado */
  step: number
  /** Intentos gastados en la canción */
  attempt: number
  lines: Line[]
  /** Respuesta que se está mostrando, si todavía no se tocó Continuar */
  feedback: Feedback | null
}

export const FRESH: Progress = { step: 0, attempt: 0, lines: [], feedback: null }

const keyFor = (puzzle: Puzzle) => `pistas:progreso:${puzzle.id}`

// lo guardado solo sirve si la canción y los desafíos son los mismos
const fingerprint = (puzzle: Puzzle) => JSON.stringify([puzzle.source, puzzle.puzzles])

// el almacenamiento puede estar bloqueado o lleno: en ese caso se juega sin guardar
export function loadProgress(puzzle: Puzzle): Progress {
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(puzzle)) ?? 'null')
    if (saved?.fingerprint !== fingerprint(puzzle)) return FRESH
    return saved.progress
  } catch {
    return FRESH
  }
}

export function saveProgress(puzzle: Puzzle, progress: Progress) {
  try {
    localStorage.setItem(keyFor(puzzle), JSON.stringify({ fingerprint: fingerprint(puzzle), progress }))
  } catch {
    // sin almacenamiento no hay nada que hacer
  }
}

export function clearProgress(puzzle: Puzzle) {
  try {
    localStorage.removeItem(keyFor(puzzle))
  } catch {
    // ídem
  }
}
