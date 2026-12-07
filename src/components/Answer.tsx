import type { Feedback } from '../lib/progress'
import type { Album } from '../lib/source'
import { RichText } from './RichText'
import { Sleeve } from './Sleeve'
import { Timeline } from './Timeline'

type Props = Feedback & { album: Album | null; albums: Record<number, Album>; onContinue: () => void }

export function Answer({ stamp, detail, order, verses, album, albums, onContinue }: Props) {
  return (
    <>
      {album && !order && <Sleeve album={album} />}
      <div className="stamp">{stamp}</div>
      <p className="detail">
        <RichText parts={detail} />
      </p>
      {verses && (
        <ol className="verses" aria-label="Orden correcto">
          {verses.map((verse, i) => (
            <li key={i}>{verse}</li>
          ))}
        </ol>
      )}
      {order && <Timeline order={order} albums={albums} />}
      <div className={order ? 'foot actions stuck' : 'foot actions'}>
        {/* sin desplazar la página: la lista de discos puede ser más alta que la pantalla */}
        <button className="primary" ref={(button) => button?.focus({ preventScroll: true })} onClick={onContinue}>Continuar</button>
      </div>
    </>
  )
}
