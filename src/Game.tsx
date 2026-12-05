import { useState } from 'react'
import { ChallengeView } from './components/ChallengeView'
import { PlayButton } from './components/PlayButton'
import { Result } from './components/Result'
import { SongPhase } from './components/SongPhase'
import { shareText, type Line } from './lib/game'
import type { Loaded } from './lib/load'

export function Game({ puzzle, player, albumSongs }: Loaded) {
  const [step, setStep] = useState(0) // 0: canción; 1..n: desafíos
  const [lines, setLines] = useState<Line[]>([])
  const [message, setMessage] = useState<string | null>(null)

  function done(line: Line | null, text: string) {
    if (line) setLines([...lines, line])
    setMessage(text)
  }

  function next() {
    setMessage(null)
    setStep(step + 1)
  }

  function view() {
    if (message !== null)
      return (
        <>
          <p>{message}</p>
          <button autoFocus onClick={next}>Continuar</button>
        </>
      )
    if (step === 0) return <SongPhase puzzle={puzzle} onDone={done} />
    const challenge = puzzle.puzzles[step - 1]
    if (!challenge) return <Result text={shareText(puzzle.number, lines)} />
    return <ChallengeView key={step} challenge={challenge} song={puzzle.song} albumSongs={albumSongs} onDone={done} />
  }

  return (
    <>
      <h1>Pistas #{puzzle.number}</h1>
      <PlayButton player={player} />
      {view()}
    </>
  )
}
