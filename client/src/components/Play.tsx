import { useEffect, useMemo, useState } from 'react'
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'
import { Link } from 'react-router-dom'
import { chooseMinimalMove } from '../engine/minimalEngine'
import './Play.css'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1] as const
const CAPTURE_ORDER: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p']

const PIECE_GLYPH: Record<Color, Record<PieceSymbol, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
}

function capturedPieces(game: Chess) {
  const taken: { w: PieceSymbol[]; b: PieceSymbol[] } = { w: [], b: [] }

  for (const move of game.history({ verbose: true })) {
    if (!move.captured) continue
    // Captured piece belonged to the opponent of the side that moved.
    const owner: Color = move.color === 'w' ? 'b' : 'w'
    taken[owner].push(move.captured)
  }

  const sortCaptures = (pieces: PieceSymbol[]) =>
    [...pieces].sort(
      (a, b) => CAPTURE_ORDER.indexOf(a) - CAPTURE_ORDER.indexOf(b),
    )

  return {
    byWhite: sortCaptures(taken.b), // black pieces white captured
    byBlack: sortCaptures(taken.w), // white pieces black captured
  }
}

function gameFromMoves(moves: string[]) {
  const game = new Chess()
  for (const move of moves) game.move(move)
  return game
}

function statusMessage(game: Chess): string {
  if (game.isCheckmate()) {
    return game.turn() === 'w' ? 'Checkmate — you lose.' : 'Checkmate — you win!'
  }
  if (game.isStalemate()) return 'Draw by stalemate.'
  if (game.isThreefoldRepetition()) return 'Draw by repetition.'
  if (game.isInsufficientMaterial()) return 'Draw — insufficient material.'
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

  const game = useMemo(() => gameFromMoves(moves), [moves])
  const board = game.board()
  const over = game.isGameOver()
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

  function resetGame() {
    clearSelection()
    setMoves([])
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
    return true
  }

  function selectSquare(square: Square) {
    if (!playerToMove) return

    if (selected) {
      const legal = game
        .moves({ square: selected, verbose: true })
        .find((move) => move.to === square)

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
    if (position.isGameOver() || position.turn() !== 'b') return

    const timer = window.setTimeout(() => {
      const choice = chooseMinimalMove(position)
      if (!choice) return
      position.move({
        from: choice.from,
        to: choice.to,
        promotion: choice.promotion ?? undefined,
      })
      clearSelection()
      setMoves(position.history())
    }, 350)

    return () => window.clearTimeout(timer)
  }, [moves])

  return (
    <div className="play-page">
      <header className="play-header">
        <Link className="play-back" to="/">
          Chess Project
        </Link>
        <h1>Play</h1>
        <p>You are White. The engine replies with a legal move from the current position.</p>
      </header>

      <div className="play-layout">
        <div className="play-board-wrap">
          <div className="play-board" role="grid" aria-label="Chess board">
            {RANKS.map((rank) =>
              FILES.map((file, fileIndex) => {
                const square = `${file}${rank}` as Square
                const piece = board[8 - rank]?.[fileIndex]
                const dark = (fileIndex + rank) % 2 === 0
                const isSelected = selected === square
                const isTarget = targets.includes(square)
                const occupiedTarget = isTarget && Boolean(piece)
                const isLastMove =
                  lastMove !== null && (square === lastMove.from || square === lastMove.to)

                return (
                  <button
                    key={square}
                    type="button"
                    className={[
                      'play-square',
                      dark ? 'play-square--dark' : 'play-square--light',
                      isSelected ? 'play-square--selected' : '',
                      isTarget ? 'play-square--target' : '',
                      occupiedTarget ? 'play-square--capture' : '',
                      isLastMove ? 'play-square--last' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-label={square}
                    onClick={() => selectSquare(square)}
                    disabled={over || thinking}
                  >
                    {piece && (
                      <span className={`play-piece play-piece--${piece.color}`} aria-hidden="true">
                        {PIECE_GLYPH[piece.color][piece.type]}
                      </span>
                    )}
                    {isTarget && !piece && <span className="play-dot" aria-hidden="true" />}
                    <span className="play-coord" aria-hidden="true">
                      {fileIndex === 0 ? rank : ''}
                      {rank === 1 ? file : ''}
                    </span>
                  </button>
                )
              }),
            )}
          </div>
        </div>

        <aside className="play-side">
          <p className="play-status" aria-live="polite">
            {statusMessage(game)}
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
