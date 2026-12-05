import { useEffect, useState } from 'react'
import type { Player } from '../lib/load'

export function Turntable({ player }: { player: Player }) {
  const [playing, setPlaying] = useState(false)

  // al salir de la pantalla se corta el audio
  useEffect(() => () => player.pause(), [player])

  function toggle() {
    if (playing) player.pause()
    else player.play(() => setPlaying(false))
    setPlaying(!playing)
  }

  return (
    <div className={playing ? 'turntable playing' : 'turntable'} data-testid="turntable">
      <div className="deck" aria-hidden="true">
        <div className="disc" />
        <div className="arm" />
      </div>
      <button className="primary play" onClick={toggle}>{playing ? '⏸ Pausar' : '▶ Escuchar'}</button>
    </div>
  )
}
