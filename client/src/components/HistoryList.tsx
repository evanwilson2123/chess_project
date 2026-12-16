import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AuthRequestError } from '../authApi.ts'
import { gameResultLabel, listGames, type GameSummary } from '../gamesApi.ts'
import './Play.css'
import './History.css'

function formatWhen(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(timestamp)
}

function HistoryList() {
  const [games, setGames] = useState<GameSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [needsSignIn, setNeedsSignIn] = useState(false)

  useEffect(() => {
    let active = true
    listGames()
      .then((next) => {
        if (!active) return
        setGames(next)
      })
      .catch((err: unknown) => {
        if (!active) return
        if (err instanceof AuthRequestError && err.status === 401) {
          setNeedsSignIn(true)
          setGames([])
          return
        }
        setError(err instanceof Error ? err.message : 'Could not load your games.')
        setGames([])
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="play-page history-page">
      <header className="play-header">
        <div className="play-header__links">
          <Link className="play-back" to="/">
            Chess Project
          </Link>
          <Link className="play-back" to="/play">
            Play
          </Link>
        </div>
        <h1>Game history</h1>
        <p>Open a finished game and step through every move you and the engine played.</p>
      </header>

      {needsSignIn && (
        <p className="history-empty">
          <Link to="/#account">Sign in</Link> to see the games saved on this account.
        </p>
      )}
      {error && (
        <p className="play-save-note" role="alert">
          {error}
        </p>
      )}
      {games === null && !needsSignIn && <p className="history-empty">Loading your games…</p>}
      {games && games.length === 0 && !needsSignIn && !error && (
        <p className="history-empty">No finished games yet. A game appears here after it ends.</p>
      )}
      {games && games.length > 0 && (
        <ul className="history-list">
          {games.map((game) => (
            <li key={game.id}>
              <Link className="history-row" to={`/history/${game.id}`}>
                <span className="history-row__meta">
                  <span>{formatWhen(game.createdAt)}</span>
                  <span className={`history-row__result history-row__result--${game.status}`}>
                    {gameResultLabel(game.status)}
                  </span>
                </span>
                <span className="history-row__moves">
                  {game.preview || 'No moves yet'}
                  {game.moveCount > 0 ? ` · ${game.moveCount} ${game.moveCount === 1 ? 'move' : 'moves'}` : ''}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default HistoryList
