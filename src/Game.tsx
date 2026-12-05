import { useState } from 'react'
import { Answer, type Feedback } from './components/Answer'
import { ChallengeView } from './components/ChallengeView'
import { Result } from './components/Result'
import { SongPhase } from './components/SongPhase'
import type { Line } from './lib/game'
import type { Loaded } from './lib/load'

export function Game(game: Loaded) {
  const { puzzle, player, album } = game
  const [step, setStep] = useState(0) // 0: canción; 1..n: desafíos
  const [lines, setLines] = useState<Line[]>([])
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const challenge = puzzle.puzzles[step - 1]
  // La tapa recién se muestra cuando no queda ningún desafío de disco por responder
  const pending = puzzle.puzzles.slice(feedback ? step : Math.max(step - 1, 0))
  const revealAlbum = !pending.some((c) => c.type === 'disc')

  function done(line: Line | null, next: Feedback) {
    if (line) setLines([...lines, line])
    setFeedback(next)
  }

  function next() {
    setFeedback(null)
    setStep(step + 1)
  }

  function view() {
    if (feedback) return <Answer {...feedback} album={step > 0 && revealAlbum ? album : null} onContinue={next} />
    if (step === 0) return <SongPhase puzzle={puzzle} catalog={game.catalog} player={player} onDone={done} />
    if (!challenge) return <Result number={puzzle.number} lines={lines} album={album} caption={`${puzzle.song} · ${puzzle.band}`} />
    return <ChallengeView key={step} {...game} challenge={challenge} revealAlbum={revealAlbum} onDone={done} />
  }

  return (
    <main className="app">
      <header>
        <h1>Pistas</h1>
        <span className="soft">#{puzzle.number}</span>
      </header>
      {step > 0 && challenge && <p className="soft">Fase 2 · {step} de {puzzle.puzzles.length} · {puzzle.song}</p>}
      {view()}
    </main>
  )
}
