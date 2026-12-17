import type { Line, Puzzle, Slot } from './game'
import type { Rich } from './text'


export type Feedback = {
  stamp: string
  detail: Rich
  /** IDs de disco en el orden correcto, para mostrarlo cuando se erró al ordenar */
  order?: number[]
  /** Versos en el orden correcto, para mostrarlo cuando no se ordenaron bien */
  verses?: string[]
}

export type Progress = {
  /** 0: canción; 1..n: desafíos; n+1: resultado */
  step: number
  /** Espacios de pista usados en la canción */
  slots: Slot[]
  /** Se pidió la banda: ya no hay que adivinarla */
  bandAsked: boolean
  /** Se acertó la banda al errar la canción: queda fija, sin costo */
  bandFound: boolean
  lines: Line[]
  /** Respuesta que se está mostrando, si todavía no se tocó Continuar */
  feedback: Feedback | null
}

export const FRESH: Progress = { step: 0, slots: [], bandAsked: false, bandFound: false, lines: [], feedback: null }

const keyFor = (puzzle: Puzzle) => `pistas:progreso:${puzzle.id}`

/** Subir al cambiar la forma de Progress, para no leer datos viejos */
const FORMAT = 7

// lo guardado solo sirve si la canción y los desafíos son los mismos (la extra solo cuenta si hay)
const fingerprint = (puzzle: Puzzle) => JSON.stringify([FORMAT, puzzle.source, puzzle.clips, puzzle.puzzles, ...(puzzle.bonus ? [puzzle.bonus] : [])])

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
