import { useEffect, useMemo, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import { Link, useParams } from 'react-router-dom'
import { AuthRequestError } from '../authApi.ts'
import { fetchGame, gameResultLabel, type GameDetail, type GameMove } from '../gamesApi.ts'
import Chessboard from './Chessboard.tsx'
import './Play.css'
import './History.css'

function positionAt(moves: GameMove[], ply: number) {
  const game = new Chess()
  const applied = moves.slice(0, ply)
  for (const move of applied) game.move(move.san)
  return game
}

function GameReplay() {
  const { gameId } = useParams()
  const [game, setGame] = useState<GameDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ply, setPly] = useState(0)

  useEffect(() => {
    const id = Number(gameId)
    if (!Number.isInteger(id) || id < 1) {
      setError('That game was not found.')
      return
    }
    let active = true
    fetchGame(id)
      .then((next) => {
        if (!active) return
        setGame(next)
        setPly(0)
      })
      .catch((err: unknown) => {
        if (!active) return
        if (err instanceof AuthRequestError && err.status === 401) {
          setError('Sign in to open this game.')
          return
        }
        setError(err instanceof Error ? err.message : 'Could not load that game.')
      })
    return () => {
      active = false
    }
  }, [gameId])

  const moves = game?.moves ?? []
  // uses cached moves to render the game state
  const position = useMemo(() => positionAt(moves, ply), [moves, ply])
  const current = ply > 0 ? moves[ply - 1] : null
  const lastMove = current ? { from: current.from as Square, to: current.to as Square } : null

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'ArrowRight') {
        setPly((value) => Math.min(moves.length, value + 1))
      } else if (event.key === 'ArrowLeft') {
        setPly((value) => Math.max(0, value - 1))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moves.length])

  return (
    <div className="play-page history-page">
      <header className="play-header">
        <div className="play-header__links">
          <Link className="play-back" to="/history">
            All games
          </Link>
          <Link className="play-back" to="/play">
            Play
          </Link>
        </div>
        <h1>{game ? `Game ${game.id}` : 'Game'}</h1>
        <p>
          {game
            ? `${gameResultLabel(game.status)}. Step with the buttons or the left and right arrow keys.`
            : 'Loading this game.'}
        </p>
      </header>

      {error && (
        <p className="play-save-note" role="alert">
          {error}{' '}
          {error.startsWith('Sign in') && <Link to="/#account">Sign in</Link>}
        </p>
      )}

      {game && (
        <div className="play-layout">
          <div className="play-board-wrap">
            <Chessboard game={position} lastMove={lastMove} disabled />
          </div>
          <aside className="play-side">
            <p className="play-status" aria-live="polite">
              {ply === 0
                ? 'Starting position'
                : current
                  ? `${current.playedBy === 'user' ? 'You' : 'Engine'} played ${current.san}`
                  : 'Starting position'}
            </p>
            <div className="history-controls">
              <button className="play-btn history-controls__btn" type="button" onClick={() => setPly(0)} disabled={ply === 0}>
                Start
              </button>
              <button
                className="play-btn history-controls__btn"
                type="button"
                onClick={() => setPly((value) => Math.max(0, value - 1))}
                disabled={ply === 0}
              >
                Previous
              </button>
              <button
                className="play-btn history-controls__btn"
                type="button"
                onClick={() => setPly((value) => Math.min(moves.length, value + 1))}
                disabled={ply === moves.length}
              >
                Next
              </button>
              <button
                className="play-btn history-controls__btn"
                type="button"
                onClick={() => setPly(moves.length)}
                disabled={ply === moves.length}
              >
                End
              </button>
            </div>
            <p className="history-ply">
              Move {ply} of {moves.length}
            </p>
            {moves.length === 0 ? (
              <p className="play-history__empty">This game has no moves yet.</p>
            ) : (
              <ol className="play-history__list">
                {Array.from({ length: Math.ceil(moves.length / 2) }, (_, index) => {
                  const white = moves[index * 2]
                  const black = moves[index * 2 + 1]
                  return (
                    <li key={index}>
                      <span className="play-history__num">{index + 1}.</span>
                      {white && (
                        <button
                          type="button"
                          className={ply === white.ply ? 'history-move history-move--current' : 'history-move'}
                          onClick={() => setPly(white.ply)}
                        >
                          {white.san}
                        </button>
                      )}
                      {black ? (
                        <button
                          type="button"
                          className={ply === black.ply ? 'history-move history-move--current' : 'history-move'}
                          onClick={() => setPly(black.ply)}
                        >
                          {black.san}
                        </button>
                      ) : (
                        <span className="play-history__waiting">…</span>
                      )}
                    </li>
                  )
                })}
              </ol>
            )}
          </aside>
        </div>
      )}
    </div>
  )
}

export default GameReplay
