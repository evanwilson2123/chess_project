# Chess Project

A browser chess app. You play White against a built-in engine, and signed-in games are saved so a finished game can be replayed move by move.

AI assisted in the CSS styling of the pages and the chess board.

## Technologies

- TypeScript
- React 19
- Vite
- Node.js 22.13 or newer
- Express 5
- PostgreSQL
- HTML and CSS

## External libraries

Runtime libraries:

- `react` and `react-dom` — page UI
- `react-router-dom` — client routes
- `chess.js` — legal moves, check, checkmate, and draw detection on the client and the server
- `express` — HTTP API and production static hosting
- `cors` — cross-origin API requests
- `dotenv` — loads `DATABASE_URL` from a local `.env` file
- `pg` — PostgreSQL client

Development tools:

- `vite` and `@vitejs/plugin-react` — client dev server and build
- `typescript` — client and server builds
- `tsx` — runs the server in development
- `concurrently` — starts the client and server together
- `oxlint` — client linting
- `@types/react`, `@types/react-dom`, `@types/node`, `@types/express`, `@types/cors`, and `@types/pg` — TypeScript types

The welcome, play, history, and replay pages use the Figtree and Instrument Serif fonts from Google Fonts.

## Functionality

### Pages

- `/` — home page with log in, sign up, sign out, a short list of finished games, and a sample scores section
- `/play` — play a game against the engine
- `/history` — list finished games for the signed-in account
- `/history/:gameId` — replay one finished game
- `/status` — API health check

### Accounts

- Sign up and log in with a username and password
- Passwords are stored as scrypt hashes
- A session cookie keeps the account signed in for 7 days
- Signing out clears the session

### Play

- You play White. The engine plays Black.
- Click a piece, then a highlighted square, to move
- The board shows legal targets, the last move, captured pieces, and the move list
- A pawn promotion from the board becomes a queen
- The engine searches a few moves ahead, prefers checkmate, and otherwise values material and checks
- A game ends on checkmate, stalemate, repetition, insufficient material, the fifty-move rule, or the move limit
- After 50 moves by each side, an unfinished game is a draw
- Guests can play. Saving starts when a signed-in player makes the first move.

### Saved games

- Accounts, sessions, games, and moves are stored in PostgreSQL
- Each saved move records who played it, the color, the notation, and the from and to squares
- A game in progress stays stored and stays out of history
- History lists a game after it ends, with the result: win, loss, or draw
- Replay starts from the opening position. Use Start, Previous, Next, End, the move list, or the left and right arrow keys.

### Server

- `GET /api/health`
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `POST /api/games`, `GET /api/games`, `GET /api/games/:id`, `POST /api/games/:id/moves`
- The server creates the database tables on startup from `server/schema.sql`
- In production, the same server serves the built client

## Where it stands

Play, accounts, saved finished games, and move-by-move replay are in place. The engine is a small search in this project. The home page still says Stockfish, and the scores block shows sample names and records. The scores link points at `/scores`, and that page is not built yet. The play page starts a new board each visit. An unfinished saved game remains in the database and stays hidden until that game ends.

## Setup

```bash
npm run install:all
```

Set `DATABASE_URL` to a PostgreSQL connection string. Locally, put it in `server/.env`. `server/.env.example` shows the format.

## Development

```bash
npm run dev
```

- Client: http://localhost:5173
- Server: http://localhost:3001
- The client proxies `/api` to the server

Or run them separately:

```bash
npm run dev:client
npm run dev:server
```

## Build

```bash
npm run build
npm start
```

## Render

`render.yaml` defines the web service. The service needs Node 22 and `DATABASE_URL` set to the Postgres connection string. On Render, use the database Internal Database URL. The server creates the tables on startup.
