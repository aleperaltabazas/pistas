import { CHALLENGE_MAX, isOtherSong, isSame, pickSongs, sameAlbumDetail, plainVerse, scoreArrange, scoreBpm, scoreLightning, scoreLyrics, scoreSameScale, scoreTrack, scoreYear, type Challenge, type Line, type Score } from '../lib/game'
import { NOTES, pitchClass, scoreKey } from '../lib/music'
import { otherSongOptions } from '../lib/catalog'
import type { Loaded } from '../lib/load'
import type { Feedback } from '../lib/progress'
import { strong, type Rich } from '../lib/text'
import { Arrange } from './Arrange'
import { BpmPicker } from './BpmPicker'
import { Choices } from './Choices'
import { FirstSong } from './FirstSong'
import { HintText } from './HintText'
import { DiscPicker } from './DiscPicker'
import { Lightning } from './Lightning'
import { Lyrics } from './Lyrics'
import { KeyPicker } from './KeyPicker'
import { SameScale } from './SameScale'
import { Verse } from './Verse'
import { OtherSong } from './OtherSong'
import { Sleeve } from './Sleeve'
import { TrackPlacer } from './TrackPlacer'
import { YearPicker } from './YearPicker'

type Props = Pick<Loaded, 'puzzle' | 'catalog' | 'album' | 'albums' | 'albumSongs' | 'tracks' | 'previewUrl'> & {
  challenge: Challenge
  /** false mientras falte adivinar el disco: ni tapa ni nombre */
  revealAlbum: boolean
  onDone: (line: Line | null, feedback: Feedback) => void
}

const STAMPS = { '✅': '¡Bien!', '🟨': '¡Casi!', '❌': 'No' }

export function ChallengeView({ challenge, revealAlbum, puzzle, catalog, album, albums, albumSongs, tracks, previewUrl, onDone }: Props) {
  /** `note` se agrega a la marca del resultado compartido, por ejemplo por cuánto se fue */
  function done(emoji: string, { points, max, mark }: Score, detail: Rich, order?: number[], note = '') {
    onDone({ emoji, mark: mark + note, points, max }, { stamp: STAMPS[mark], detail, order })
  }
  const allOrNothing = (ok: boolean): Score => ({ points: ok ? CHALLENGE_MAX : 0, max: CHALLENGE_MAX, mark: ok ? '✅' : '❌' })
  const sleeve = revealAlbum && <Sleeve album={album} />
  const albumName = revealAlbum ? <em>{album.title}</em> : 'el disco'

  switch (challenge.type) {
    case 'disc':
      return (
        <DiscPicker options={challenge.options} albums={albums}
          onAnswer={(id) => done('💿', allOrNothing(id === challenge.answer), ['Salió en ', strong(albums[challenge.answer].title), '.'])} />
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
              done('🗓️', score, ['Salió en ', strong(challenge.answer), '. Dijiste ', strong(year), `${diff}.`])
            }} />
        </>
      )
    case 'trackNumber':
      return (
        <TrackPlacer song={puzzle.song} count={Math.max(album.trackCount, challenge.answer)}
          onAnswer={(n) => done('🔢', scoreTrack(n, challenge.answer), ['Es el tema ', strong(challenge.answer), '. Dijiste ', strong(n), '.'])} />
      )
    case 'arrange':
      return (
        <Arrange answer={challenge.answer} albums={albums}
          onAnswer={(order) => {
            const score = scoreArrange(order, challenge.answer)
            if (score.mark === '✅') done('⏮️', score, ['Ese era el orden.'])
            else done('⏮️', score, ['Así iban, del ', strong('más viejo al más nuevo'), ':'], challenge.answer)
          }} />
      )
    case 'trivia':
      return (
        <Choices title={<HintText text={challenge.question} />} options={challenge.options}
          onAnswer={(i) => {
            const answer = challenge.options[challenge.answer]
            done('💬', allOrNothing(i === challenge.answer), [strong(answer), `.${challenge.note ? ` ${challenge.note}` : ''}`])
          }} />
      )
    case 'lightning':
      return (
        <Lightning questions={challenge.questions}
          onDone={(hits) => done('⚡', scoreLightning(hits, challenge.questions.length), ['Acertaste ', strong(hits), ` de ${challenge.questions.length}.`])} />
      )
    case 'key': {
      const name = (note: number, mode: string) => `${note === pitchClass(challenge.tonic) ? challenge.tonic : NOTES[note]} ${mode === 'major' ? 'mayor' : 'menor'}`
      return (
        <KeyPicker album={revealAlbum ? album : null} previewUrl={previewUrl}
          onAnswer={(guess) => {
            const answer = { note: pitchClass(challenge.tonic), mode: challenge.mode }
            done('🎹', scoreKey(guess, answer), ['Está en ', strong(name(answer.note, answer.mode)), '. Dijiste ', strong(name(guess.note, guess.mode)), '.'])
          }} />
      )
    }
    case 'sameScale': {
      if (challenge.options.some((id) => !tracks[id]))
        return (
          <div className="foot actions">
            <button onClick={() => onDone(null, { stamp: 'Salteado', detail: ['No se pudieron obtener las canciones: este desafío no cuenta.'] })}>Saltear</button>
          </div>
        )
      return (
        <SameScale song={puzzle.song} album={revealAlbum ? album : null} previewUrl={previewUrl} options={challenge.options} tracks={tracks}
          onAnswer={(picked) => {
            const names = challenge.answer.map((id) => tracks[id]?.title).filter((title) => title !== undefined)
            const detail: Rich = ['En su misma escala: ', ...names.flatMap((name, i) => (i ? [', ', strong(name)] : [strong(name)])), '.']
            done('🎼', scoreSameScale(picked, challenge.answer), detail)
          }} />
      )
    }
    case 'lyrics':
      return (
        <Lyrics verses={challenge.verses}
          onAnswer={(order) => {
            const score = scoreLyrics(order, challenge.verses)
            const detail: Rich = score.mark === '✅' ? ['Ese era el orden.'] : ['Así iban:']
            onDone(
              { emoji: '📜', mark: score.mark, points: score.points, max: score.max },
              { stamp: STAMPS[score.mark], detail, verses: score.mark === '✅' ? undefined : challenge.verses.map(plainVerse) },
            )
          }} />
      )
    case 'verse': {
      const whole = (word: Rich[number]): Rich => [...(challenge.before ? [`${challenge.before} `] : []), word, ...(challenge.after ? [` ${challenge.after}`] : [])]
      return (
        <Verse before={challenge.before} after={challenge.after}
          onAnswer={(word) => {
            const ok = isSame(word, challenge.answer)
            if (ok) done('✍️', allOrNothing(ok), [...whole(strong(challenge.answer)), '.'])
            else done('✍️', allOrNothing(ok), ['Dice: ', ...whole(challenge.answer), '.'])
          }} />
      )
    }
    case 'bpm':
      return (
        <BpmPicker title={<>¿Cuál es el tempo de {puzzle.song}?</>} album={revealAlbum ? album : null} previewUrl={previewUrl}
          onAnswer={(bpm) => {
            const score = scoreBpm(bpm, challenge.answer, challenge.margin)
            // en el amarillo se cuenta por cuánto se fue; en el resultado compartido sí va (+5, -12)
            const off = bpm - challenge.answer
            const note = score.mark === '🟨' ? `${off > 0 ? '+' : ''}${off}` : ''
            done('🥁', score, ['Va a ', strong(challenge.answer), ' BPM. Dijiste ', strong(bpm), ' BPM.'], undefined, note)
          }} />
      )
    case 'firstSong':
      return <FirstSong catalog={catalog} band={puzzle.band} song={puzzle.song} songs={challenge.songs} onDone={onDone} />
    case 'singer':
      return (
        <Choices title={<>¿Quién canta {puzzle.song}?</>} options={challenge.options}
          onAnswer={(i) => done('🎤', allOrNothing(challenge.options[i] === challenge.answer), ['La canta ', strong(challenge.answer), '.'])} />
      )
    case 'anotherSong': {
      const valid = challenge.answers.length ? challenge.answers : albumSongs
      if (!valid.length)
        return (
          <div className="foot actions">
            <button onClick={() => onDone(null, { stamp: 'Salteado', detail: ['No se pudo obtener la lista de temas: este desafío no cuenta.'] })}>Saltear</button>
          </div>
        )
      return (
        <>
          {sleeve}
          <OtherSong title={<>Nombrá otra canción de {albumName}</>} options={otherSongOptions(catalog, puzzle.band, valid, puzzle.song)}
            onAnswer={(v) => done('🎶', allOrNothing(isOtherSong(v, valid, puzzle.song)), sameAlbumDetail(pickSongs(valid, [puzzle.song, v])))} />
        </>
      )
    }
  }
}
