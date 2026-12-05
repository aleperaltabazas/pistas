import { useState } from 'react'
import { shareText, type Line } from '../lib/game'
import type { Album } from '../lib/source'
import { Sleeve } from './Sleeve'

type Props = { number: number; lines: Line[]; album: Album; caption: string }

export function Result({ number, lines, album, caption }: Props) {
  const [status, setStatus] = useState('Copiar resultado')
  const text = shareText(number, lines)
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
      <p className="soft">{caption}</p>
      <pre data-testid="share">{text}</pre>
      <div className="foot actions">
        <button className="primary" onClick={copy}>{status}</button>
      </div>
    </>
  )
}
