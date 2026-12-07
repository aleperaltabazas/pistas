import { useEffect, useRef, useState } from 'react'

/** Cuánto antes se agenda cada golpe, en segundos */
const LOOKAHEAD = 0.1
/** Cada cuánto se revisa si toca un golpe, en milisegundos */
const TICK_MS = 25

/** Un golpe seco: un oscilador muy corto */
function click(audio: AudioContext, at: number) {
  const volume = audio.createGain()
  volume.gain.setValueAtTime(0.0001, at)
  volume.gain.linearRampToValueAtTime(0.5, at + 0.002)
  volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.05)
  volume.connect(audio.destination)
  const oscillator = audio.createOscillator()
  oscillator.type = 'square'
  oscillator.frequency.value = 1000
  oscillator.connect(volume)
  oscillator.start(at)
  oscillator.stop(at + 0.06)
}

/** Metrónomo que sigue el tempo en vivo: mover `bpm` mientras suena cambia el intervalo del próximo golpe */
export function useMetronome(bpm: number) {
  const [on, setOn] = useState(false)
  const tempo = useRef(bpm)
  const context = useRef<AudioContext>(undefined)
  useEffect(() => {
    tempo.current = bpm
  }, [bpm])
  useEffect(() => () => void context.current?.close?.(), [])

  useEffect(() => {
    if (!on) return
    context.current ??= new AudioContext()
    const audio = context.current
    void audio.resume()
    let last = -Infinity
    const run = () => {
      const now = audio.currentTime
      const next = last + 60 / tempo.current
      if (next > now + LOOKAHEAD) return
      last = Math.max(next, now)
      click(audio, last)
    }
    run()
    const timer = window.setInterval(run, TICK_MS)
    return () => window.clearInterval(timer)
  }, [on])

  return { on, toggle: () => setOn((current) => !current) }
}
