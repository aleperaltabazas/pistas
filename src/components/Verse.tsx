import { useState } from 'react'

type Props = { before: string; after: string; onAnswer: (word: string) => void }

/** Un verso con una palabra tapada, que se escribe */
export function Verse({ before, after, onAnswer }: Props) {
  const [word, setWord] = useState('')
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onAnswer(word)
      }}
    >
      <h2>Completá el verso</h2>
      <p className="verse" data-testid="verse">
        {[before, '_____', after].filter(Boolean).join(' ')}
      </p>
      <div className="foot fields">
        <input aria-label="Palabra que falta" autoComplete="off" spellCheck={false} required value={word}
          onChange={(event) => setWord(event.target.value)} />
      </div>
      <div className="actions">
        <button className="primary">Responder</button>
      </div>
    </form>
  )
}
