import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { fetchCurrentUser, login, logout, register, type AuthUser } from '../authApi.ts'
import { gameResultLabel, listGames, type GameSummary } from '../gamesApi.ts'
import './Welcome.css'

const USERNAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{2,31}$/

type AuthMode = 'login' | 'signup'

const SCORES = [
  { name: 'Mira Chen', rating: 1842, record: '24–8–3' },
  { name: 'Jonah Reed', rating: 1766, record: '19–11–5' },
  { name: 'Ava Okonkwo', rating: 1710, record: '31–14–2' },
  { name: 'Leo Park', rating: 1688, record: '12–6–4' },
]

function Welcome() {
  const [mode, setMode] = useState<AuthMode>('login')
  const [user, setUser] = useState<AuthUser | null>(null)
  const [sessionReady, setSessionReady] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [note, setNote] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [recentGames, setRecentGames] = useState<GameSummary[] | null>(null)

  useEffect(() => {
    let active = true
    fetchCurrentUser()
      .then((current) => {
        if (active) setUser(current)
      })
      .catch((err: unknown) => {
        if (active) {
          setNote(err instanceof Error ? err.message : 'Could not reach the server.')
        }
      })
      .finally(() => {
        if (active) setSessionReady(true)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!sessionReady || !user) {
      setRecentGames(user ? null : [])
      return
    }
    let active = true
    listGames()
      .then((games) => {
        if (active) setRecentGames(games)
      })
      .catch(() => {
        if (active) setRecentGames([])
      })
    return () => {
      active = false
    }
  }, [sessionReady, user])

  function switchMode(next: AuthMode) {
    setMode(next)
    setNote(null)
    setConfirmPassword('')
  }

  async function handleLogout() {
    setPending(true)
    setNote(null)
    try {
      await logout()
      setUser(null)
      setPassword('')
      setConfirmPassword('')
    } catch (err: unknown) {
      setNote(err instanceof Error ? err.message : 'Could not sign out.')
    } finally {
      setPending(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedUsername = username.trim()
    if (!USERNAME_PATTERN.test(trimmedUsername)) {
      setNote(
        'Username must be 3–32 characters and use letters, numbers, dots, hyphens, or underscores.',
      )
      return
    }
    if (password.length < 8 || password.length > 128) {
      setNote('Password must be 8–128 characters.')
      return
    }
    if (mode === 'signup' && password !== confirmPassword) {
      setNote('Passwords do not match.')
      return
    }

    setPending(true)
    setNote(null)
    try {
      const nextUser =
        mode === 'login'
          ? await login(trimmedUsername, password)
          : await register(trimmedUsername, password)
      setUser(nextUser)
      setUsername(nextUser.username)
      setPassword('')
      setConfirmPassword('')
    } catch (err: unknown) {
      setNote(err instanceof Error ? err.message : 'Could not reach the server.')
    } finally {
      setPending(false)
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
          <h1>Train against A Chess Engine. Relive every move.</h1>
          <p className="welcome-lede">
            Log in, challenge the engine, scrub through your games, and climb the board against other players.
          </p>
          {sessionReady && user ? (
            <p className="welcome-session">Signed in as {user.username}</p>
          ) : null}
          <div className="welcome-cta">
            {sessionReady && user ? (
              <>
                <Link className="welcome-btn welcome-btn--primary" to="/play">
                  Play
                </Link>
                <button
                  className="welcome-btn welcome-btn--ghost"
                  type="button"
                  onClick={() => void handleLogout()}
                  disabled={pending}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <a
                  className="welcome-btn welcome-btn--primary"
                  href="#account"
                  onClick={() => switchMode('login')}
                >
                  Log in
                </a>
                <a
                  className="welcome-btn welcome-btn--ghost"
                  href="#account"
                  onClick={() => switchMode('signup')}
                >
                  Sign up
                </a>
                <Link className="welcome-btn welcome-btn--ghost" to="/play">
                  Play
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="welcome-section welcome-login" id="account" aria-labelledby="account-heading">
        <div className="welcome-section__intro">
          <h2 id="account-heading">
            {user ? 'Your account' : mode === 'login' ? 'Log in' : 'Create an account'}
          </h2>
          <p>
            {user
              ? 'This session stays on this browser until you sign out. Your account remains in the local database.'
              : mode === 'login'
                ? 'Pick up where you left off — your games, ratings, and unfinished matches stay with your account.'
                : 'Choose a username and password. The account is stored locally and you are signed in right away.'}
          </p>
        </div>
        {user ? (
          <div className="welcome-login__form">
            <p className="welcome-account__name">{user.username}</p>
            <p className="welcome-account__meta">Signed in</p>
            <button
              className="welcome-btn welcome-btn--primary"
              type="button"
              onClick={() => void handleLogout()}
              disabled={pending}
            >
              {pending ? 'Signing out…' : 'Sign out'}
            </button>
            {note && (
              <p className="welcome-login__note welcome-login__note--error" role="alert">
                {note}
              </p>
            )}
          </div>
        ) : (
          <form className="welcome-login__form" onSubmit={(event) => void handleSubmit(event)}>
            <div className="welcome-auth__switch" role="tablist" aria-label="Account">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
              >
                Log in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => switchMode('signup')}
              >
                Sign up
              </button>
            </div>
            <label>
              Username
              <input
                type="text"
                name="username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="your name"
                disabled={!sessionReady || pending}
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                name="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="8 or more characters"
                disabled={!sessionReady || pending}
                required
              />
            </label>
            {mode === 'signup' && (
              <label>
                Confirm password
                <input
                  type="password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat your password"
                  disabled={!sessionReady || pending}
                  required
                />
              </label>
            )}
            <button className="welcome-btn welcome-btn--primary" type="submit" disabled={!sessionReady || pending}>
              {pending ? (mode === 'login' ? 'Signing in…' : 'Creating account…') : mode === 'login' ? 'Sign in' : 'Create account'}
            </button>
            {note && (
              <p className="welcome-login__note welcome-login__note--error" role="alert">
                {note}
              </p>
            )}
          </form>
        )}
      </section>

      <section className="welcome-section" aria-labelledby="history-heading">
        <div className="welcome-section__intro">
          <h2 id="history-heading">Game history, move by move</h2>
          <p>Open a finished game and step through the line — every capture, check, and blunder still on the board.</p>
        </div>
        {!user && sessionReady && (
          <p className="welcome-history__empty">Sign in. Finished games appear here, and you can step through each move.</p>
        )}
        {user && recentGames === null && <p className="welcome-history__empty">Loading your games…</p>}
        {user && recentGames && recentGames.length === 0 && (
          <p className="welcome-history__empty">No finished games yet. A game appears here after it ends.</p>
        )}
        {user && recentGames && recentGames.length > 0 && (
          <ul className="welcome-history">
            {recentGames.slice(0, 5).map((game) => (
              <li key={game.id}>
                <Link to={`/history/${game.id}`} className="welcome-history__row">
                  <span className="welcome-history__meta">
                    <span className="welcome-history__opponent">You vs the engine</span>
                    <span className={`welcome-history__result welcome-history__result--${game.status}`}>
                      {gameResultLabel(game.status)}
                    </span>
                  </span>
                  <span className="welcome-history__moves">{game.preview || 'No moves yet'}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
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
