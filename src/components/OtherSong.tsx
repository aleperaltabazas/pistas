import { useState, type ReactNode } from 'react'
import { Combobox } from './Combobox'

type Props = { title: ReactNode; options: string[]; onAnswer: (song: string) => void }

export function OtherSong({ title, options, onAnswer }: Props) {
  const [song, setSong] = useState('')
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onAnswer(song)
      }}
    >
      <h2>{title}</h2>
      <div className="foot fields">
        <Combobox label="Canción del mismo disco" options={options} value={song} onChange={setSong} />
      </div>
      <div className="actions">
        <button className="primary">Responder</button>
      </div>
    </form>
  )
}
