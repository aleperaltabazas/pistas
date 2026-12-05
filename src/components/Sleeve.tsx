import type { Album } from '../lib/source'

export function Sleeve({ album }: { album: Album }) {
  return (
    <div className="sleeve">
      <i aria-hidden="true" />
      <img src={album.cover} alt={`Tapa de ${album.title}`} />
    </div>
  )
}
