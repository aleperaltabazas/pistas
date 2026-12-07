import { useState, type ReactNode } from 'react'
import { BPM_MAX, BPM_MIN, BPM_TOLERANCE, CHALLENGE_MAX } from '../lib/game'
import type { Album } from '../lib/source'
import { MetronomeIcon } from './MetronomeIcon'
import { PreviewCover } from './PreviewCover'
import { useMetronome } from './useMetronome'
import { usePreview } from './usePreview'

// Punto de partida fijo, igual para todos los puzzles, para que no sugiera la respuesta
const START = 120

type Props = {
  title: ReactNode
  /** Su tapa; null mientras falte adivinar el disco */
  album: Album | null
  previewUrl: string
  onAnswer: (bpm: number) => void
}

/** Se escucha la canción, se enciende un metrónomo y se mueve el slider hasta que coincidan */
export function BpmPicker({ title, album, previewUrl, onAnswer }: Props) {
  const [bpm, setBpm] = useState(START)
  const preview = usePreview()
  const metronome = useMetronome(bpm)
  const set = (value: number) => setBpm(Math.min(BPM_MAX, Math.max(BPM_MIN, value)))
  return (
    <>
      <h2>{title}</h2>
      <PreviewCover album={album} previewUrl={previewUrl} preview={preview} />
      <button type="button" className="metronome" aria-pressed={metronome.on} aria-label={metronome.on ? 'Detener metrónomo' : 'Activar metrónomo'} onClick={metronome.toggle}>
        <MetronomeIcon swinging={metronome.on} bpm={bpm} />
        Metrónomo
      </button>
      <div className="tempo">
        <button type="button" aria-label="Restar 1 BPM" onClick={() => set(bpm - 1)}>−</button>
        <output aria-live="off">{bpm} BPM</output>
        <button type="button" aria-label="Sumar 1 BPM" onClick={() => set(bpm + 1)}>+</button>
      </div>
      <input type="range" aria-label="BPM" min={BPM_MIN} max={BPM_MAX} step={1} value={bpm} onChange={(event) => set(Number(event.target.value))} />
      <p className="soft">A {BPM_TOLERANCE} BPM o menos de diferencia vale {CHALLENGE_MAX}; más lejos, menos, hasta 30 BPM.</p>
      <div className="foot actions">
        <button className="primary" onClick={() => onAnswer(bpm)}>Responder</button>
      </div>
    </>
  )
}
