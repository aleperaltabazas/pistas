import { useState } from 'react'
import type { Player } from '../lib/load'

export function PlayButton({ player }: { player: Player }) {
  const [playing, setPlaying] = useState(false)

  function toggle() {
    if (playing) player.pause()
    else player.play(() => setPlaying(false))
    setPlaying(!playing)
  }

  return <button onClick={toggle}>{playing ? '⏸ Pausar' : '▶ Escuchar'}</button>
}
