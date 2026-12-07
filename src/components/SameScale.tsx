import { useState } from 'react'
import type { Album, Track } from '../lib/source'
import { usePreview } from './usePreview'

type Props = {
  /** La canción que se juega: la referencia, no se elige */
  song: string
  /** Su tapa; null mientras falte adivinar el disco */
  album: Album | null
  previewUrl: string
  options: number[]
  tracks: Record<number, Track>
  onAnswer: (picked: number[]) => void
}

/** ¿Cuáles de estas canciones están en la misma escala que la que se juega? Se elige y se escucha cada una */
export function SameScale({ song, album, previewUrl, options, tracks, onAnswer }: Props) {
  const [picked, setPicked] = useState<number[]>([])
  const preview = usePreview()
  const toggle = (id: number) => setPicked((current) => (current.includes(id) ? current.filter((other) => other !== id) : [...current, id]))
  const listen = (title: string, url: string) => (
    <button type="button" className="listen" aria-label={`Escuchar ${title}`} onClick={() => preview.toggle(url)}>
      {preview.playing === url ? '⏸' : '▶'}
    </button>
  )
  return (
    <>
      <h2>¿Cuáles están en la misma escala?</h2>
      <p className="soft">La de referencia es la que estás jugando. Escuchá y elegí todas las que correspondan.</p>
      <ul className="scale">
        <li className="reference">
          <div className="tile">
            {album ? <img src={album.cover} alt="" /> : <div className="unknown" aria-hidden="true">?</div>}
            <span>{song}</span>
          </div>
          {listen(song, previewUrl)}
        </li>
        {options.map((id) => (
          <li key={id}>
            <button type="button" className="tile" aria-pressed={picked.includes(id)} onClick={() => toggle(id)}>
              <img src={tracks[id].cover} alt="" />
              <span>{tracks[id].title}</span>
            </button>
            {listen(tracks[id].title, tracks[id].preview)}
          </li>
        ))}
      </ul>
      <div className="foot actions">
        <button className="primary" disabled={!picked.length} onClick={() => onAnswer(picked)}>Responder</button>
      </div>
    </>
  )
}
