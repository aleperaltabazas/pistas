import { useState } from 'react'
import { pickByYear, songYear, type Catalog } from '../lib/catalog'
import { CHALLENGE_MAX, type Line } from '../lib/game'
import type { Feedback } from '../lib/progress'
import { strong } from '../lib/text'
import { Choices } from './Choices'

type Props = {
  catalog: Catalog
  band: string
  /** La canción del puzzle: no puede ser una de las opciones */
  song: string
  songs?: [string, string]
  onDone: (line: Line | null, feedback: Feedback) => void
}

/** ¿Cuál de estas dos canciones salió primero? Los años salen del catálogo */
export function FirstSong({ catalog, band, song, songs, onDone }: Props) {
  // el sorteo se hace una sola vez: volver a dibujar no cambia las canciones
  const [pair] = useState(() => songs ?? pickByYear(catalog, band, song))
  const years = pair?.map((title) => songYear(catalog, band, title))
  if (!pair || years![0] === undefined || years![1] === undefined || years![0] === years![1])
    return (
      <div className="foot actions">
        <button onClick={() => onDone(null, { stamp: 'Salteado', detail: ['No hay datos de los años: este desafío no cuenta.'] })}>Saltear</button>
      </div>
    )
  const [a, b] = years as [number, number]
  const first = a < b ? 0 : 1
  return (
    <Choices title="¿Cuál salió primero?" options={[...pair]}
      onAnswer={(i) => {
        const ok = i === first
        const [early, late] = first === 0 ? [0, 1] : [1, 0]
        onDone(
          { emoji: '⏳', mark: ok ? '✅' : '❌', points: ok ? CHALLENGE_MAX : 0, max: CHALLENGE_MAX },
          { stamp: ok ? '¡Bien!' : 'No', detail: [strong(pair[early]), ` salió en ${years![early]}; ${pair[late]}, en ${years![late]}.`] },
        )
      }} />
  )
}
