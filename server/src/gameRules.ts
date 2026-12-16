export const MOVE_LIMIT_PLIES = 100;

export function reachedMoveLimit(plyCount: number): boolean {
  return plyCount >= MOVE_LIMIT_PLIES;
}
