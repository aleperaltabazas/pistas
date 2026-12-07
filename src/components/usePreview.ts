import { useEffect, useRef, useState } from 'react'

/** Reproduce de a una vista previa por vez; tocar la que suena la pausa */
export function usePreview() {
  const audio = useRef<HTMLAudioElement>(undefined)
  const [playing, setPlaying] = useState<string | null>(null)

  function stop() {
    audio.current?.pause()
    audio.current = undefined
    setPlaying(null)
  }

  function toggle(url: string) {
    const same = playing === url
    stop()
    if (same) return
    const next = new Audio(url)
    next.onended = () => {
      if (audio.current === next) stop()
    }
    audio.current = next
    setPlaying(url)
    void next.play().catch(stop)
  }

  // al salir de la pantalla se corta
  useEffect(() => () => audio.current?.pause(), [])

  return { playing, toggle }
}
