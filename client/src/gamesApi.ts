import { AuthRequestError } from './authApi.ts'

export type GameStatus = 'active' | 'win' | 'loss' | 'draw'
export type PlayedBy = 'user' | 'bot'

export type GameMove = {
  ply: number
  playedBy: PlayedBy
  color: 'w' | 'b'
  san: string
  from: string
  to: string
  promotion: string | null
}

export type GameSummary = {
  id: number
  status: GameStatus
  createdAt: number
  finishedAt: number | null
  moveCount: number
  preview: string
}

export type GameDetail = {
  id: number
  status: GameStatus
  createdAt: number
  finishedAt: number | null
  moves: GameMove[]
}

export function gameResultLabel(status: GameStatus): string {
  switch (status) {
    case 'win':
      return 'Win'
    case 'loss':
      return 'Loss'
    case 'draw':
      return 'Draw'
    case 'active':
      return 'In progress'
  }
}

async function errorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { message?: unknown }
    if (typeof body.message === 'string' && body.message.length > 0) return body.message
  } catch {
  }
  return fallback
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  return fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init?.body ? { 'content-type': 'application/json' } : {}),
      ...init?.headers,
    },
  })
}

export async function createGame(): Promise<GameDetail> {
  const response = await request('/api/games', { method: 'POST' })
  if (!response.ok) {
    throw new AuthRequestError(await errorMessage(response, 'Could not start a saved game.'), response.status)
  }
  const body = (await response.json()) as { game?: GameDetail }
  if (!body.game) throw new AuthRequestError('The server returned an unexpected response.', response.status)
  return body.game
}

export async function listGames(): Promise<GameSummary[]> {
  const response = await request('/api/games')
  if (!response.ok) {
    throw new AuthRequestError(await errorMessage(response, 'Could not load your games.'), response.status)
  }
  const body = (await response.json()) as { games?: GameSummary[] }
  return body.games ?? []
}

export async function fetchGame(id: number): Promise<GameDetail> {
  const response = await request(`/api/games/${id}`)
  if (!response.ok) {
    throw new AuthRequestError(await errorMessage(response, 'Could not load that game.'), response.status)
  }
  const body = (await response.json()) as { game?: GameDetail }
  if (!body.game) throw new AuthRequestError('The server returned an unexpected response.', response.status)
  return body.game
}

export async function appendMove(
  id: number,
  move: { from: string; to: string; promotion?: string },
): Promise<GameDetail> {
  const response = await request(`/api/games/${id}/moves`, {
    method: 'POST',
    body: JSON.stringify(move),
  })
  if (!response.ok) {
    throw new AuthRequestError(await errorMessage(response, 'Could not save that move.'), response.status)
  }
  const body = (await response.json()) as { game?: GameDetail }
  if (!body.game) throw new AuthRequestError('The server returned an unexpected response.', response.status)
  return body.game
}
