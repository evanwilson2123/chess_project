# Chess Project

React (Vite) frontend with a Node/Express backend.

## Structure

```
chess_project/
├── client/   # React + TypeScript (Vite)
└── server/   # Express + TypeScript
```

## Setup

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
npm start
```

The production server serves the built client and the API together.

## Render

The repo includes `render.yaml`. Create a Blueprint from that file, or create a Web Service with the same build and start commands.

The service needs Node 22.13 or newer. Set `DATABASE_URL` to the Postgres connection string. Locally, put that value in `server/.env`. On Render, set `DATABASE_URL` in the service environment. The server creates the tables on startup.
