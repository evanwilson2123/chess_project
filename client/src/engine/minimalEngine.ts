import type { Chess, Move } from 'chess.js'

/** Pick a legal move from the current position. Prefers captures, else random. */
export function chooseMinimalMove(game: Chess): Move | null {
  const moves = game.moves({ verbose: true })
  if (moves.length === 0) return null

  const captures = moves.filter((move) => move.isCapture())
  const pool = captures.length > 0 ? captures : moves
  const index = Math.floor(Math.random() * pool.length)
  return pool[index] ?? null
}
