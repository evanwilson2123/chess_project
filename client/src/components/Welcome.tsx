import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import './Welcome.css'

const HISTORY_PREVIEW = [
  { id: 'g1', opponent: 'Stockfish · Level 5', result: 'Win', moves: '1.e4 c5 2.Nf3 d6 3.Bb5+' },
  { id: 'g2', opponent: 'Stockfish · Level 8', result: 'Loss', moves: '1.d4 Nf6 2.c4 e6 3.Nc3 Bb4' },
  { id: 'g3', opponent: 'Stockfish · Level 3', result: 'Draw', moves: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5' },
]

const SCORES = [
  { name: 'Mira Chen', rating: 1842, record: '24–8–3' },
  { name: 'Jonah Reed', rating: 1766, record: '19–11–5' },
  { name: 'Ava Okonkwo', rating: 1710, record: '31–14–2' },
  { name: 'Leo Park', rating: 1688, record: '12–6–4' },
]

type SignedInUser = {
  id: number
  username: string
}

function Welcome() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loginNote, setLoginNote] = useState<string | null>(null)
  const [user, setUser] = useState<SignedInUser | null>(null)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let active = true

    fetch('/api/auth/me')
      .then(async (response) => {
        if (response.status === 401) return
        const body = (await response.json()) as { user?: SignedInUser; message?: string }
        if (!response.ok) throw new Error(body.message ?? `HTTP ${response.status}`)
        if (!body.user || typeof body.user.username !== 'string') {
          throw new Error('The server returned an invalid account response.')
        }
        if (active) setUser(body.user)
      })
      .catch((error: unknown) => {
        if (active) {
          setLoginNote(error instanceof Error ? error.message : 'Could not connect to the server.')
        }
      })

    return () => {
      active = false
    }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSubmitting(true)
    setLoginNote(null)

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const body = (await response.json()) as { user?: SignedInUser; message?: string }

      if (!response.ok) {
        setLoginNote(body.message ?? `Request failed (HTTP ${response.status}).`)
        return
      }

      if (!body.user || typeof body.user.username !== 'string') {
        throw new Error('The server returned an invalid account response.')
      }

      setUser(body.user)
      setPassword('')
      setLoginNote(mode === 'register' ? 'Account created and signed in.' : 'Signed in successfully.')
    } catch (error) {
      setLoginNote(error instanceof Error ? error.message : 'Could not connect to the server.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleLogout() {
    setIsSubmitting(true)
    setLoginNote(null)

    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' })
      if (!response.ok) throw new Error(`Sign out failed (HTTP ${response.status}).`)
      setUser(null)
      setPassword('')
      setLoginNote('You have signed out.')
    } catch (error) {
      setLoginNote(error instanceof Error ? error.message : 'Could not connect to the server.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="welcome-page">
      <header className="welcome-hero">
        <div className="welcome-hero__board" aria-hidden="true">
          <div className="welcome-hero__grid" />
          <svg className="welcome-hero__piece" viewBox="0 0 120 160" role="img">
            <title>Knight</title>
            <path
              fill="currentColor"
              d="M86 148H34c-4 0-7-3-7-7v-6c0-18 10-28 22-36-10-4-22-14-26-30-2-8 2-16 10-18 4-14 16-24 30-26 2-6 8-10 14-10 8 0 14 6 14 14 0 2 0 4-2 6 12 6 20 18 20 32 0 10-4 18-10 24 8 6 14 16 14 28v22c0 4-3 7-7 7zM52 42c-8 2-14 10-14 18 0 10 8 18 18 22 4-8 12-14 22-16-2-12-10-22-26-24z"
            />
          </svg>
        </div>

        <div className="welcome-hero__copy">
          <p className="welcome-brand">Chess Project</p>
          <h1>Train against Stockfish. Relive every move.</h1>
          <p className="welcome-lede">
            Log in, challenge the engine, scrub through your games, and climb the board against other players.
          </p>
          <div className="welcome-cta">
            <a className="welcome-btn welcome-btn--primary" href="#login">
              Log in
            </a>
            <Link className="welcome-btn welcome-btn--ghost" to="/play">
              Play
            </Link>
          </div>
        </div>
      </header>

      <section className="welcome-section welcome-login" id="login" aria-labelledby="login-heading">
        <div className="welcome-section__intro">
          <h2 id="login-heading">{user ? 'Your account' : mode === 'register' ? 'Create account' : 'Log in'}</h2>
          <p>
            {user
              ? 'You are signed in and can continue playing.'
              : 'Create an account or sign in to pick up where you left off.'}
          </p>
        </div>
        <form className="welcome-login__form" onSubmit={handleSubmit}>
          {user ? (
            <>
              <p>Signed in as <strong>{user.username}</strong>.</p>
              <button
                className="welcome-btn welcome-btn--primary"
                type="button"
                onClick={handleLogout}
                disabled={isSubmitting}
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <label>
                Username
                <input
                  type="text"
                  name="username"
                  autoComplete="username"
                  minLength={mode === 'register' ? 3 : undefined}
                  maxLength={32}
                  pattern={mode === 'register' ? '[A-Za-z0-9_]+' : undefined}
                  required
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="Your username"
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  name="password"
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  minLength={mode === 'register' ? 8 : undefined}
                  maxLength={128}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'}
                />
              </label>
              <button className="welcome-btn welcome-btn--primary" type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}
              </button>
              <button
                className="welcome-login__toggle"
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login')
                  setLoginNote(null)
                }}
              >
                {mode === 'login' ? 'Need an account? Create one' : 'Already have an account? Sign in'}
              </button>
            </>
          )}
          {loginNote && (
            <p className="welcome-login__note" role="status">
              {loginNote}
            </p>
          )}
        </form>
      </section>

      <section className="welcome-section" aria-labelledby="history-heading">
        <div className="welcome-section__intro">
          <h2 id="history-heading">Game history, move by move</h2>
          <p>Open a finished game and step through the line — every capture, check, and blunder still on the board.</p>
        </div>
        <ul className="welcome-history">
          {HISTORY_PREVIEW.map((game) => (
            <li key={game.id}>
              <Link to={`/history/${game.id}`} className="welcome-history__row">
                <span className="welcome-history__meta">
                  <span className="welcome-history__opponent">{game.opponent}</span>
                  <span className={`welcome-history__result welcome-history__result--${game.result.toLowerCase()}`}>
                    {game.result}
                  </span>
                </span>
                <span className="welcome-history__moves">{game.moves}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link className="welcome-text-link" to="/history">
          Browse full history
        </Link>
      </section>

      <section className="welcome-section welcome-scores" aria-labelledby="scores-heading">
        <div className="welcome-section__intro">
          <h2 id="scores-heading">Other players’ scores</h2>
          <p>See who’s climbing the ladder — ratings and recent records from the same Stockfish arena.</p>
        </div>
        <ol className="welcome-scores__list">
          {SCORES.map((player, index) => (
            <li key={player.name}>
              <span className="welcome-scores__rank">{index + 1}</span>
              <span className="welcome-scores__name">{player.name}</span>
              <span className="welcome-scores__rating">{player.rating}</span>
              <span className="welcome-scores__record">{player.record}</span>
            </li>
          ))}
        </ol>
        <Link className="welcome-text-link" to="/scores">
          View all scores
        </Link>
      </section>
    </div>
  )
}

export default Welcome
