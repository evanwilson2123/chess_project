import type { Chess, Square } from 'chess.js'
import { PIECE_GLYPH } from '../pieces.ts'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1] as const

type ChessboardProps = {
  game: Chess
  selected?: Square | null
  targets?: Square[]
  lastMove?: { from: Square; to: Square } | null
  disabled?: boolean
  onSquareClick?: (square: Square) => void
}

function Chessboard({
  game,
  selected = null,
  targets = [],
  lastMove = null,
  disabled = false,
  onSquareClick,
}: ChessboardProps) {
  const board = game.board()

  return (
    <div className="play-board" role="grid" aria-label="Chess board">
      {RANKS.map((rank) =>
        FILES.map((file, fileIndex) => {
          const square = `${file}${rank}` as Square
          const piece = board[8 - rank]?.[fileIndex]
          const dark = (fileIndex + rank) % 2 === 0
          const isSelected = selected === square
          const isTarget = targets.includes(square)
          const occupiedTarget = isTarget && Boolean(piece)
          const isLastMove = lastMove !== null && (square === lastMove.from || square === lastMove.to)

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
              onClick={() => onSquareClick?.(square)}
              disabled={disabled || !onSquareClick}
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
  )
}

export default Chessboard
