import { useEffect, useRef } from 'react'
import { frequency } from '../lib/music'

const LENGTH = 1.2

/** Toca acordes sueltos con osciladores; el audio se crea al primer toque, que es cuando el navegador lo permite */
export function useTones() {
  const context = useRef<AudioContext>(undefined)
  useEffect(() => () => void context.current?.close?.(), [])

  /** `semitones` cuenta desde el Do central */
  return function play(semitones: number[]) {
    context.current ??= new AudioContext()
    const audio = context.current
    void audio.resume()
    const now = audio.currentTime
    const volume = audio.createGain()
    volume.gain.setValueAtTime(0.0001, now)
    volume.gain.linearRampToValueAtTime(0.25, now + 0.03)
    volume.gain.exponentialRampToValueAtTime(0.0001, now + LENGTH)
    volume.connect(audio.destination)
    for (const semitone of semitones) {
      const oscillator = audio.createOscillator()
      oscillator.type = 'triangle'
      oscillator.frequency.value = frequency(semitone)
      oscillator.connect(volume)
      oscillator.start(now)
      oscillator.stop(now + LENGTH + 0.05)
    }
  }
}
