export type AuthUser = {
  id: number
  username: string
}

export class AuthRequestError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'AuthRequestError'
    this.status = status
  }
}

async function errorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { message?: unknown }
    if (typeof body.message === 'string' && body.message.length > 0) {
      return body.message
    }
  } catch {
  }
  return fallback
}

async function postCredentials(
  path: string,
  username: string,
  password: string,
): Promise<AuthUser> {
  const response = await fetch(path, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })

  if (!response.ok) {
    throw new AuthRequestError(
      await errorMessage(response, 'Could not complete that request.'),
      response.status,
    )
  }

  const body = (await response.json()) as { user?: AuthUser }
  if (!body.user || typeof body.user.username !== 'string') {
    throw new AuthRequestError('The server returned an unexpected response.', response.status)
  }
  return body.user
}

export function login(username: string, password: string): Promise<AuthUser> {
  return postCredentials('/api/auth/login', username, password)
}

export function register(username: string, password: string): Promise<AuthUser> {
  return postCredentials('/api/auth/register', username, password)
}

export async function logout(): Promise<void> {
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
  })
  if (!response.ok) {
    throw new AuthRequestError(await errorMessage(response, 'Could not sign out.'), response.status)
  }
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  const response = await fetch('/api/auth/me', { credentials: 'include' })
  if (response.status === 401) return null
  if (!response.ok) {
    throw new AuthRequestError(
      await errorMessage(response, 'Could not check your session.'),
      response.status,
    )
  }
  const body = (await response.json()) as { user?: AuthUser }
  return body.user ?? null
}
