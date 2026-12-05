import type { Line, Puzzle, Slot } from './game'

export type Feedback = { stamp: string; detail: string }

export type Progress = {
  /** 0: canción; 1..n: desafíos; n+1: resultado */
  step: number
  /** Espacios de pista usados en la canción */
  slots: Slot[]
  lines: Line[]
  /** Respuesta que se está mostrando, si todavía no se tocó Continuar */
  feedback: Feedback | null
}

export const FRESH: Progress = { step: 0, slots: [], lines: [], feedback: null }

const keyFor = (puzzle: Puzzle) => `pistas:progreso:${puzzle.id}`

/** Subir al cambiar la forma de Progress, para no leer datos viejos */
const FORMAT = 2

// lo guardado solo sirve si la canción y los desafíos son los mismos
const fingerprint = (puzzle: Puzzle) => JSON.stringify([FORMAT, puzzle.source, puzzle.clips, puzzle.puzzles])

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

const RULES_KEY = 'pistas:reglas-vistas'

export function hasSeenRules() {
  try {
    return localStorage.getItem(RULES_KEY) !== null
  } catch {
    return false
  }
}

export function markRulesSeen() {
  try {
    localStorage.setItem(RULES_KEY, '1')
  } catch {
    // sin almacenamiento se vuelven a mostrar la próxima vez
  }
}
