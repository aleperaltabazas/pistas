import { useState } from 'react'
import { chord, NOTES, type Key, type Mode } from '../lib/music'
import type { Album } from '../lib/source'
import { usePreview } from './usePreview'
import { useTones } from './useTones'

type Props = {
  /** Su tapa; null mientras falte adivinar el disco */
  album: Album | null
  previewUrl: string
  onAnswer: (key: Key) => void
}

const MODES: [Mode, string][] = [['major', 'Mayor'], ['minor', 'Menor']]

/** ¿En qué escala está la canción? Se escucha la canción y cada acorde, se elige y se confirma */
export function KeyPicker({ album, previewUrl, onAnswer }: Props) {
  const [note, setNote] = useState<number | null>(null)
  const [mode, setMode] = useState<Mode>('major')
  const preview = usePreview()
  const tone = useTones()
  const playing = preview.playing === previewUrl

  // un acorde mayor y uno menor suenan distinto: así se compara contra la canción
  function pick(next: number, nextMode: Mode) {
    setNote(next)
    setMode(nextMode)
    tone(chord(next, nextMode))
  }

  return (
    <>
      <h2>¿En qué escala está?</h2>
      <p className="soft">Escuchá la canción, probá notas hasta que una encaje y confirmala.</p>
      <button type="button" className="cover" aria-label={playing ? 'Pausar la canción' : 'Escuchar la canción'} onClick={() => preview.toggle(previewUrl)}>
        {album ? <img src={album.cover} alt="" /> : <span className="unknown" aria-hidden="true">?</span>}
        <span className="state" aria-hidden="true">{playing ? '⏸' : '▶'}</span>
      </button>
      <div className="modes">
        {MODES.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={mode === value} onClick={() => (note === null ? setMode(value) : pick(note, value))}>
            {label}
          </button>
        ))}
      </div>
      <div className="notes">
        {NOTES.map((label, i) => (
          <button key={label} type="button" aria-pressed={note === i} onClick={() => pick(i, mode)}>
            {label}
          </button>
        ))}
      </div>
      <div className="foot actions">
        <button className="primary" disabled={note === null} onClick={() => onAnswer({ note: note!, mode })}>Responder</button>
      </div>
    </>
  )
}
