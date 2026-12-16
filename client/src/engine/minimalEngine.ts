import { Chess, type Move, type PieceSymbol } from 'chess.js'

const MATE_SCORE = 100_000
const SEARCH_DEPTH = 3

const PIECE_VALUE: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0,
}

function evaluate(game: Chess): number {
  if (game.isCheckmate()) return game.turn() === 'b' ? -MATE_SCORE : MATE_SCORE
  if (game.isDraw()) return 0

  let score = 0
  for (const row of game.board()) {
    for (const piece of row) {
      if (!piece) continue
      const value = PIECE_VALUE[piece.type]
      score += piece.color === 'b' ? value : -value
    }
  }

  if (game.isCheck()) score += game.turn() === 'w' ? 45 : -45
  return score
}

function movePriority(move: Move): number {
  let score = 0
  if (move.san.includes('#')) score += 10_000
  if (move.san.includes('+')) score += 80
  if (move.captured) score += PIECE_VALUE[move.captured] * 10 - PIECE_VALUE[move.piece]
  if (move.promotion) score += PIECE_VALUE[move.promotion]
  return score
}

function orderedMoves(game: Chess): Move[] {
  return game.moves({ verbose: true }).sort((a, b) => movePriority(b) - movePriority(a))
}

function apply(game: Chess, move: Move): void {
  game.move({
    from: move.from,
    to: move.to,
    promotion: move.promotion,
  })
}

function search(game: Chess, depth: number, alpha: number, beta: number): number {
  if (depth === 0 || game.isGameOver()) return evaluate(game)

  const maximizing = game.turn() === 'b'
  let best = maximizing ? -Infinity : Infinity

  for (const move of orderedMoves(game)) {
    apply(game, move)
    const score = search(game, depth - 1, alpha, beta)
    game.undo()

    if (maximizing) {
      best = Math.max(best, score)
      alpha = Math.max(alpha, score)
    } else {
      best = Math.min(best, score)
      beta = Math.min(beta, score)
    }
    if (beta <= alpha) break
  }

  return best
}

export function chooseMinimalMove(game: Chess): Move | null {
  const moves = orderedMoves(game)
  if (moves.length === 0) return null

  let bestScore = -Infinity
  const bestMoves: Move[] = []

  for (const move of moves) {
    apply(game, move)
    const score = search(game, SEARCH_DEPTH - 1, -Infinity, Infinity)
    game.undo()

    if (score > bestScore) {
      bestScore = score
      bestMoves.length = 0
      bestMoves.push(move)
    } else if (score === bestScore) {
      bestMoves.push(move)
    }
  }

  const index = Math.floor(Math.random() * bestMoves.length)
  return bestMoves[index] ?? moves[0] ?? null
}
