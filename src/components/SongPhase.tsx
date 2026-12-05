import { useState } from 'react'
import { isSame, scoreSong, SONG_POINTS, type Line, type Puzzle } from '../lib/game'
import { Question } from './Question'

type Props = { puzzle: Puzzle; onDone: (line: Line, message: string) => void }

export function SongPhase({ puzzle, onDone }: Props) {
  const [attempt, setAttempt] = useState(0)
  const total = SONG_POINTS.length

  function finish(guessed: number | null) {
    const points = scoreSong(guessed)
    const mark = `${guessed === null ? 'X' : guessed + 1}/${total}`
    const answer = `${puzzle.song}, de ${puzzle.band}`
    onDone(
      { emoji: '🎵', mark, points, max: SONG_POINTS[0] },
      guessed === null ? `Era ${answer}. +0` : `✅ ${answer}. +${points}`,
    )
  }

  const miss = () => (attempt === total - 1 ? finish(null) : setAttempt(attempt + 1))

  return (
    <>
      <ul>
        {puzzle.hints.slice(0, attempt).map((hint) => (
          <li key={hint}>{hint}</li>
        ))}
      </ul>
      <Question
        title={`Intento ${attempt + 1} de ${total}`}
        fields={[{ label: 'Banda' }, { label: 'Canción' }]}
        onAnswer={([band, song]) => (isSame(band, puzzle.band) && isSame(song, puzzle.song) ? finish(attempt) : miss())}
      >
        <button type="button" onClick={miss}>Pasar</button>
      </Question>
    </>
  )
}
