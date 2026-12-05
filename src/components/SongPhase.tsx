import { useMemo, useState } from 'react'
import { bandOptions, bandsPlaying, songOptions, type Catalog } from '../lib/catalog'
import { isSame, scoreSong, SONG_POINTS, type Line, type Puzzle } from '../lib/game'
import type { Player } from '../lib/load'
import type { Feedback } from '../lib/progress'
import { Combobox } from './Combobox'
import { Turntable } from './Turntable'

type Props = {
  puzzle: Puzzle
  catalog: Catalog
  player: Player
  /** Intentos ya gastados */
  attempt: number
  onMiss: () => void
  onDone: (line: Line, feedback: Feedback) => void
}

export function SongPhase({ puzzle, catalog, player, attempt, onMiss, onDone }: Props) {
  const total = SONG_POINTS.length
  const [song, setSong] = useState('')
  // auto: la completó el juego a partir de la canción, no la eligió la persona
  const [band, setBand] = useState({ name: '', auto: false })
  // una banda autocompletada no limita las canciones: si no, no se podría cambiar de tema
  const filter = band.auto ? '' : band.name
  const songs = useMemo(() => songOptions(catalog, filter), [catalog, filter])
  const performers = useMemo(() => bandsPlaying(catalog, song), [catalog, song])
  const bands = performers.length ? performers : bandOptions(catalog)

  function chooseSong(value: string) {
    setSong(value)
    if (band.name && !band.auto) return
    const playing = bandsPlaying(catalog, value)
    setBand(playing.length === 1 ? { name: playing[0], auto: true } : { name: '', auto: false })
  }

  function finish(guessed: number | null) {
    const points = scoreSong(guessed)
    const mark = `${guessed === null ? 'X' : guessed + 1}/${total}`
    const answer = `${puzzle.song}, de ${puzzle.band}`
    onDone(
      { emoji: '🎵', mark, points, max: SONG_POINTS[0] },
      guessed === null ? { stamp: 'No salió +0', detail: `Era ${answer}` } : { stamp: `¡Bien! +${points}`, detail: answer },
    )
  }

  function miss() {
    setBand({ name: '', auto: false })
    setSong('')
    if (attempt === total - 1) finish(null)
    else onMiss()
  }

  return (
    <>
      <Turntable player={player} />
      <div className="tries" aria-label={`Intento ${attempt + 1} de ${total}`}>
        {SONG_POINTS.map((points, i) => (
          <span key={points} className={i < attempt ? 'missed' : i === attempt ? 'current' : ''}>
            {i < attempt ? '✕' : i === attempt ? `${points} pts` : points}
          </span>
        ))}
      </div>
      {puzzle.hints.map((hint, i) =>
        i < attempt ? (
          <div key={hint} className="hint">{hint}</div>
        ) : (
          <div key={hint} className="hint locked">Pista {i + 1} bloqueada</div>
        ),
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (isSame(band.name, puzzle.band) && isSame(song, puzzle.song)) finish(attempt)
          else miss()
        }}
      >
        <div className="fields foot">
          <Combobox label="Canción" options={songs} value={song} onChange={chooseSong} />
          <Combobox label="Banda" options={bands} value={band.name} onChange={(name) => setBand({ name, auto: false })} />
        </div>
        <div className="row">
          <button className="primary">Responder</button>
          <button type="button" onClick={miss}>Pasar</button>
        </div>
      </form>
    </>
  )
}
