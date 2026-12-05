import { useEffect, useState } from 'react'
import type { Player } from '../lib/load'

export function useClips(player: Player) {
  /** Clip que está sonando, o null */
  const [playing, setPlaying] = useState<number | null>(null)

  // al salir de la pantalla se corta el audio
  useEffect(() => () => player.pause(), [player])

  function play(clip: number) {
    setPlaying(clip)
    player.play(clip, () => setPlaying(null))
  }

  function toggle(clip: number) {
    if (playing !== clip) return play(clip)
    player.pause()
    setPlaying(null)
  }

  return { playing, play, toggle }
}
