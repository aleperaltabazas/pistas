import { isOtherSong, isSame, scoreTrack, scoreYear, type Challenge, type Line } from '../lib/game'
import { Arrange } from './Arrange'
import { Question } from './Question'

type Props = {
  challenge: Challenge
  song: string
  albumSongs: string[]
  onDone: (line: Line | null, message: string) => void
}

export function ChallengeView({ challenge, song, albumSongs, onDone }: Props) {
  function done(emoji: string, score: { points: number; max: number; mark: string }, correct: string | number, detail = '') {
    const { points, max, mark } = score
    onDone({ emoji, mark, points, max }, `${mark}${detail} +${points} de ${max}. Respuesta: ${correct}`)
  }
  const allOrNothing = (ok: boolean, max: number) => ({ points: ok ? max : 0, max, mark: ok ? '✅' : '❌' })

  switch (challenge.type) {
    case 'disc':
      return (
        <Question title="¿En qué disco salió?" fields={[{ label: 'Disco' }]}
          onAnswer={([v]) => done('💿', allOrNothing(isSame(v, challenge.answer), 1), challenge.answer)} />
      )
    case 'year':
      return (
        <Question title="¿En qué año salió el disco?" fields={[{ label: 'Año', type: 'number' }]}
          onAnswer={([v]) => {
            const score = scoreYear(Number(v), challenge.answer, challenge.margin)
            // la diferencia se muestra acá, pero no va al resultado compartido
            done('🗓️', score, challenge.answer, score.mark === '🟨' ? ` (±${score.diff})` : '')
          }} />
      )
    case 'trackNumber':
      return (
        <Question title="¿Qué número de tema es en el disco?" fields={[{ label: 'Número de tema', type: 'number', min: 1 }]}
          onAnswer={([v]) => done('🔢', scoreTrack(Number(v), challenge.answer), challenge.answer)} />
      )
    case 'arrange':
      return (
        <Arrange answer={challenge.answer}
          onAnswer={(order) => done('⏮️', allOrNothing(order.every((d, i) => d === challenge.answer[i]), 2), challenge.answer.join(' → '))} />
      )
    case 'anotherSong': {
      const valid = challenge.answers.length ? challenge.answers : albumSongs
      if (!valid.length)
        return <button onClick={() => onDone(null, 'No se pudo obtener la lista de temas: este desafío no cuenta.')}>Saltear</button>
      return (
        <Question title="Nombrá otra canción del mismo disco" fields={[{ label: 'Canción del mismo disco' }]}
          onAnswer={([v]) => done('🎶', allOrNothing(isOtherSong(v, valid, song), 2), valid.join(', '))} />
      )
    }
  }
}
