import { useState } from 'react'
import { shareText, type Line } from '../lib/game'
import type { Album } from '../lib/source'
import { Sleeve } from './Sleeve'

type Props = { number?: number; lines: Line[]; album: Album; song: string; band: string }

export function Result({ number, lines, album, song, band }: Props) {
  const [status, setStatus] = useState('Copiar resultado')
  // la dirección desde la que se está jugando, sin ?n= ni otros parámetros
  const text = shareText(number, lines, new URL('./', window.location.href).href)
  const total = (key: 'points' | 'max') => lines.reduce((sum, line) => sum + line[key], 0)
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setStatus('Copiado'),
      () => setStatus('No se pudo copiar'),
    )
  return (
    <>
      <div className="score">{total('points')}<small>/{total('max')}</small></div>
      <Sleeve album={album} />
      <p className="detail">
        <b>{song}</b> · <b>{band}</b>
      </p>
      <pre data-testid="share">{text}</pre>
      <div className="foot actions">
        <button className="primary" onClick={copy}>{status}</button>
      </div>
    </>
  )
}
