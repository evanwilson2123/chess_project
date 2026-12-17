import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type PieceSymbol, type Square } from 'chess.js'
import { Link } from 'react-router-dom'
import { fetchCurrentUser } from '../authApi.ts'
import { chooseMinimalMove } from '../engine/minimalEngine.ts'
import { reachedMoveLimit } from '../gameRules.ts'
import { appendMove, createGame } from '../gamesApi.ts'
import { PIECE_GLYPH } from '../pieces.ts'
import Chessboard from './Chessboard.tsx'
import './Play.css'

const CAPTURE_ORDER: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p']

type SavedMove = {
  from: Square
  to: Square
  promotion?: string
}

type GameSlot = {
  id: number | null
}

function capturedPieces(game: Chess) {
  const taken: { w: PieceSymbol[]; b: PieceSymbol[] } = { w: [], b: [] }

  for (const move of game.history({ verbose: true })) {
    if (!move.captured) continue
    const owner = move.color === 'w' ? 'b' : 'w'
    taken[owner].push(move.captured)
  }

  const sortCaptures = (pieces: PieceSymbol[]) =>
    [...pieces].sort((a, b) => CAPTURE_ORDER.indexOf(a) - CAPTURE_ORDER.indexOf(b))

  return {
    byWhite: sortCaptures(taken.b),
    byBlack: sortCaptures(taken.w),
  }
}

function gameFromMoves(moves: string[]) {
  const game = new Chess()
  for (const move of moves) game.move(move)
  return game
}

function statusMessage(game: Chess, plyCount: number): string {
  if (game.isCheckmate()) {
    return game.turn() === 'w' ? 'Checkmate — you lose.' : 'Checkmate — you win!'
  }
  if (game.isStalemate()) return 'Draw by stalemate.'
  if (game.isThreefoldRepetition()) return 'Draw by repetition.'
  if (game.isInsufficientMaterial()) return 'Draw — insufficient material.'
  if (game.isDrawByFiftyMoves()) return 'Draw by the fifty-move rule.'
  if (reachedMoveLimit(plyCount)) return 'Draw — move limit reached.'
  if (game.isDraw()) return 'Draw.'
  if (game.isCheck()) {
    return game.turn() === 'w' ? 'Your turn — you are in check.' : 'Engine thinking… (check)'
  }
  return game.turn() === 'w' ? 'Your turn.' : 'Engine thinking…'
}

function Play() {
  const [moves, setMoves] = useState<string[]>([])
  const [selected, setSelected] = useState<Square | null>(null)
  const [targets, setTargets] = useState<Square[]>([])
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [saveNote, setSaveNote] = useState<string | null>(null)
  const slotRef = useRef<GameSlot>({ id: null })
  const saveQueue = useRef(Promise.resolve())
  const sessionPromise = useRef<Promise<boolean> | null>(null)

  if (sessionPromise.current === null) {
    sessionPromise.current = fetchCurrentUser()
      .then((user) => {
        setSignedIn(user !== null)
        return user !== null
      })
      .catch(() => {
        setSignedIn(false)
        return false
      })
  }
  // uses cached moves to render the game state
  const game = useMemo(() => gameFromMoves(moves), [moves])
  // checks if the game is over or if the move limit has been reached
  const over = game.isGameOver() || reachedMoveLimit(moves.length)
  const thinking = !over && game.turn() === 'b'
  const playerToMove = game.turn() === 'w' && !over
  const lastMove = useMemo(() => {
    const history = game.history({ verbose: true })
    const move = history[history.length - 1]
    return move ? { from: move.from, to: move.to } : null
  }, [game])
  const captures = useMemo(() => capturedPieces(game), [game])

  function clearSelection() {
    setSelected(null)
    setTargets([])
  }

  function rememberMove(move: SavedMove) {
    const slot = slotRef.current
    const session = sessionPromise.current
    if (!session) return
    saveQueue.current = saveQueue.current.then(async () => {
      try {
        const shouldSave = await session
        if (!shouldSave) return
        if (slot.id === null) {
          const created = await createGame()
          slot.id = created.id
        }
        await appendMove(slot.id, move)
        setSaveNote(null)
      } catch (error: unknown) {
        setSaveNote(error instanceof Error ? error.message : 'Could not save that move.')
      }
    })
  }

  function resetGame() {
    clearSelection()
    setMoves([])
    setSaveNote(null)
    slotRef.current = { id: null }
  }

  function playMove(from: Square, to: Square, promotion?: string) {
    const next = gameFromMoves(moves)
    const result = next.move({
      from,
      to,
      promotion: promotion === 'q' || promotion === 'r' || promotion === 'b' || promotion === 'n' ? promotion : undefined,
    })
    if (!result) return false
    clearSelection()
    setMoves(next.history())
    rememberMove({
      from: result.from,
      to: result.to,
      promotion: result.promotion,
    })
    return true
  }

  function selectSquare(square: Square) {
    if (!playerToMove) return

    if (selected) {
      const legal = game.moves({ square: selected, verbose: true }).find((move) => move.to === square)

      if (legal) {
        playMove(selected, square, legal.promotion ? 'q' : undefined)
        return
      }

      if (selected === square) {
        clearSelection()
        return
      }
    }

    const piece = game.get(square)
    if (!piece || piece.color !== 'w') {
      clearSelection()
      return
    }

    setSelected(square)
    setTargets(game.moves({ square, verbose: true }).map((move) => move.to))
  }

  useEffect(() => {
    const position = gameFromMoves(moves)
    if (position.isGameOver() || reachedMoveLimit(moves.length) || position.turn() !== 'b') return

    const timer = window.setTimeout(() => {
      const choice = chooseMinimalMove(position)
      if (!choice) return
      const result = position.move({
        from: choice.from,
        to: choice.to,
        promotion: choice.promotion ?? undefined,
      })
      if (!result) return
      clearSelection()
      setMoves(position.history())
      rememberMove({
        from: result.from,
        to: result.to,
        promotion: result.promotion,
      })
    }, 350)

    return () => window.clearTimeout(timer)
  }, [moves])

  return (
    <div className="play-page">
      <header className="play-header">
        <div className="play-header__links">
          <Link className="play-back" to="/">
            Chess Project
          </Link>
          <Link className="play-back" to="/history">
            History
          </Link>
        </div>
        <h1>Play</h1>
        <p>
          {signedIn
            ? 'You are White. The engine plays for checkmate. After 50 moves each, an unfinished game is a draw.'
            : signedIn === false
              ? 'You are White. Sign in to save this game. After 50 moves each, an unfinished game is a draw.'
              : 'You are White. The engine plays for checkmate. After 50 moves each, an unfinished game is a draw.'}
        </p>
        {saveNote && (
          <p className="play-save-note" role="alert">
            {saveNote}
          </p>
        )}
      </header>

      <div className="play-layout">
        <div className="play-board-wrap">
          <Chessboard
            game={game}
            selected={selected}
            targets={targets}
            lastMove={lastMove}
            disabled={over || thinking}
            onSquareClick={selectSquare}
          />
        </div>

        <aside className="play-side">
          <p className="play-status" aria-live="polite">
            {statusMessage(game, moves.length)}
          </p>

          <section className="play-captures" aria-labelledby="captures-heading">
            <h2 id="captures-heading">Taken</h2>
            <div className="play-captures__row">
              <span className="play-captures__label">You</span>
              <span className="play-captures__count">{captures.byWhite.length}</span>
              <span className="play-captures__pieces" aria-label={`You captured ${captures.byWhite.length}`}>
                {captures.byWhite.length === 0
                  ? '—'
                  : captures.byWhite.map((type, i) => (
                      <span key={`w-${type}-${i}`} className="play-captures__glyph play-captures__glyph--b">
                        {PIECE_GLYPH.b[type]}
                      </span>
                    ))}
              </span>
            </div>
            <div className="play-captures__row">
              <span className="play-captures__label">Engine</span>
              <span className="play-captures__count">{captures.byBlack.length}</span>
              <span className="play-captures__pieces" aria-label={`Engine captured ${captures.byBlack.length}`}>
                {captures.byBlack.length === 0
                  ? '—'
                  : captures.byBlack.map((type, i) => (
                      <span key={`b-${type}-${i}`} className="play-captures__glyph play-captures__glyph--w">
                        {PIECE_GLYPH.w[type]}
                      </span>
                    ))}
              </span>
            </div>
          </section>

          <button className="play-btn" type="button" onClick={resetGame}>
            New game
          </button>

          <section className="play-history" aria-labelledby="moves-heading">
            <h2 id="moves-heading">Moves</h2>
            {moves.length === 0 ? (
              <p className="play-history__empty">No moves yet. Click a white piece to start.</p>
            ) : (
              <ol className="play-history__list">
                {Array.from({ length: Math.ceil(moves.length / 2) }, (_, i) => {
                  const white = moves[i * 2]
                  const black = moves[i * 2 + 1]
                  return (
                    <li key={i}>
                      <span className="play-history__num">{i + 1}.</span>
                      <span>{white}</span>
                      {black ? <span>{black}</span> : <span className="play-history__waiting">…</span>}
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}

export default Play
