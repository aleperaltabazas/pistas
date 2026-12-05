import { useEffect, useState } from 'react'
import { Game } from './Game'
import { loadGame, type Loaded } from './lib/load'

export default function App() {
  const [game, setGame] = useState<Loaded>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    loadGame(Number(new URLSearchParams(window.location.search).get('n'))).then(setGame, (error) => {
      console.error(error)
      setFailed(true)
    })
  }, [])

  if (failed) return <p>No se pudo cargar el puzzle.</p>
  return game ? <Game {...game} /> : <p>Cargando…</p>
}
