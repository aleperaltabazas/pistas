import { isOtherSong, scoreTrack, scoreYear, type Challenge, type Line, type Score } from '../lib/game'
import type { Loaded } from '../lib/load'
import type { Feedback } from '../lib/progress'
import { Arrange } from './Arrange'
import { DiscPicker } from './DiscPicker'
import { Question } from './Question'
import { Sleeve } from './Sleeve'
import { TrackPlacer } from './TrackPlacer'
import { YearPicker } from './YearPicker'

type Props = Pick<Loaded, 'puzzle' | 'album' | 'albums' | 'albumSongs'> & {
  challenge: Challenge
  /** false mientras falte adivinar el disco: ni tapa ni nombre */
  revealAlbum: boolean
  onDone: (line: Line | null, feedback: Feedback) => void
}

const STAMPS = { '✅': '¡Bien!', '🟨': '¡Casi!', '❌': 'No' }

export function ChallengeView({ challenge, revealAlbum, puzzle, album, albums, albumSongs, onDone }: Props) {
  function done(emoji: string, { points, max, mark }: Score, detail: string) {
    onDone({ emoji, mark, points, max }, { stamp: `${STAMPS[mark]} +${points}`, detail })
  }
  const allOrNothing = (ok: boolean, max: number): Score => ({ points: ok ? max : 0, max, mark: ok ? '✅' : '❌' })
  const sleeve = revealAlbum && <Sleeve album={album} />
  const albumName = revealAlbum ? <em>{album.title}</em> : 'el disco'

  switch (challenge.type) {
    case 'disc':
      return (
        <DiscPicker options={challenge.options} albums={albums}
          onAnswer={(id) => done('💿', allOrNothing(id === challenge.answer, 1), `Salió en ${albums[challenge.answer].title}.`)} />
      )
    case 'year':
      return (
        <>
          {sleeve}
          <YearPicker title={<>¿En qué año salió {albumName}?</>}
            onAnswer={(year) => {
              const score = scoreYear(year, challenge.answer, challenge.margin)
              // la diferencia se muestra acá, pero no va al resultado compartido
              const diff = score.diff ? ` (±${score.diff})` : ''
              done('🗓️', score, `Salió en ${challenge.answer}. Dijiste ${year}${diff}.`)
            }} />
        </>
      )
    case 'trackNumber':
      return (
        <TrackPlacer song={puzzle.song} count={Math.max(album.trackCount, challenge.answer)}
          onAnswer={(n) => done('🔢', scoreTrack(n, challenge.answer), `Es el tema ${challenge.answer}. Dijiste ${n}.`)} />
      )
    case 'arrange':
      return (
        <Arrange answer={challenge.answer} albums={albums}
          onAnswer={(order) => done('⏮️', allOrNothing(order.every((id, i) => id === challenge.answer[i]), 2),
            challenge.answer.map((id) => albums[id].title).join(' → '))} />
      )
    case 'anotherSong': {
      const valid = challenge.answers.length ? challenge.answers : albumSongs
      if (!valid.length)
        return (
          <div className="foot actions">
            <button onClick={() => onDone(null, { stamp: 'Salteado', detail: 'No se pudo obtener la lista de temas: este desafío no cuenta.' })}>Saltear</button>
          </div>
        )
      return (
        <>
          {sleeve}
          <Question title={<>Nombrá otra canción de {albumName}</>} fields={[{ label: 'Canción del mismo disco' }]} hint="Una sola oportunidad. Vale 2 puntos."
            onAnswer={([v]) => done('🎶', allOrNothing(isOtherSong(v, valid, puzzle.song), 2), `Valían: ${valid.join(', ')}.`)} />
        </>
      )
    }
  }
}
