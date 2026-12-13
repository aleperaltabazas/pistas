import { useEffect, useState } from 'react'
import { Game } from './Game'
import { loadGame, NoPuzzle, type Loaded } from './lib/load'

export default function App() {
  const [game, setGame] = useState<Loaded>()
  const [failure, setFailure] = useState<string>()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    loadGame(Number(params.get('n')), params.get('id')).then(setGame, (error) => {
      console.error(error)
      setFailure(error instanceof NoPuzzle ? 'Todavía no hay puzzle para hoy.' : 'No se pudo cargar el puzzle.')
    })
  }, [])

  if (failure) return <p>{failure}</p>
  return game ? <Game {...game} /> : <p>Cargando…</p>
}
