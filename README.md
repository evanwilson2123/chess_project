# Chess Project

React (Vite) frontend with a Node/Express backend.

## Structure

```
chess_project/
├── client/   # React + TypeScript (Vite)
└── server/   # Express + TypeScript
```

## Setup

Requires Node.js 22.5 or newer.

```bash
npm run install:all
```

## Development

Run both client and server:

```bash
npm run dev
```

- Client: http://localhost:5173
- Server: http://localhost:3001
- API routes are proxied from `/api` → `http://localhost:3001`

Or run them separately:

```bash
npm run dev:client
npm run dev:server
```

## Build

```bash
npm run build
```

## Accounts

Use the **Create one** option on the welcome page to register, then sign in with that
username and password. Accounts are stored in `server/data/chess.sqlite`; passwords
are hashed and browser sessions use an HTTP-only cookie. Keep this database file
private and back it up if you need to preserve accounts.
