import { Chess, type Square } from "chess.js";
import type { PoolClient } from "pg";
import { pool } from "./db.js";
import { reachedMoveLimit } from "./gameRules.js";

export type GameStatus = "active" | "win" | "loss" | "draw";
export type PlayedBy = "user" | "bot";

export type GameSummary = {
  id: number;
  status: GameStatus;
  createdAt: number;
  finishedAt: number | null;
  moveCount: number;
  preview: string;
};

export type GameMove = {
  ply: number;
  playedBy: PlayedBy;
  color: "w" | "b";
  san: string;
  from: string;
  to: string;
  promotion: string | null;
};

export type GameDetail = {
  id: number;
  status: GameStatus;
  createdAt: number;
  finishedAt: number | null;
  moves: GameMove[];
};

type GameRow = {
  id: number;
  user_id: number;
  status: GameStatus;
  created_at: number;
  finished_at: number | null;
};

type MoveRow = {
  game_id: number;
  ply: number;
  played_by: PlayedBy;
  color: "w" | "b";
  san: string;
  from_square: string;
  to_square: string;
  promotion: string | null;
};

export type AppendFailure = {
  ok: false;
  status: 400 | 404 | 409;
  message: string;
};

const SQUARE = /^[a-h][1-8]$/;
const PROMOTIONS = new Set(["q", "r", "b", "n"]);

function toMove(row: MoveRow): GameMove {
  return {
    ply: Number(row.ply),
    playedBy: row.played_by,
    color: row.color,
    san: row.san,
    from: row.from_square,
    to: row.to_square,
    promotion: row.promotion,
  };
}

function previewFrom(moves: GameMove[]): string {
  const parts: string[] = [];
  const shown = moves.slice(0, 6);
  for (let index = 0; index < shown.length; index += 1) {
    const move = shown[index];
    if (!move) continue;
    if (index % 2 === 0) parts.push(`${index / 2 + 1}.`);
    parts.push(move.san);
  }
  if (moves.length > shown.length) parts.push("…");
  return parts.join(" ");
}

async function movesForGame(
  gameId: number,
  client: PoolClient | typeof pool = pool,
): Promise<GameMove[]> {
  const result = await client.query<MoveRow>(
    `SELECT game_id, ply, played_by, color, san, from_square, to_square, promotion
     FROM moves WHERE game_id = $1 ORDER BY ply`,
    [gameId],
  );
  return result.rows.map(toMove);
}

async function getOwnedGame(
  userId: number,
  gameId: number,
  client: PoolClient | typeof pool = pool,
): Promise<GameRow | undefined> {
  const result = await client.query<GameRow>(
    `SELECT id, user_id, status, created_at, finished_at
     FROM games WHERE id = $1 AND user_id = $2`,
    [gameId, userId],
  );
  return result.rows[0];
}

function detailFrom(row: GameRow, moves: GameMove[]): GameDetail {
  return {
    id: Number(row.id),
    status: row.status,
    createdAt: Number(row.created_at),
    finishedAt: row.finished_at === null ? null : Number(row.finished_at),
    moves,
  };
}

export async function createGame(userId: number): Promise<GameDetail> {
  const now = Date.now();
  const result = await pool.query<{ id: number }>(
    `INSERT INTO games (user_id, status, created_at, finished_at)
     VALUES ($1, 'active', $2, NULL)
     RETURNING id`,
    [userId, now],
  );
  const id = result.rows[0]?.id;
  if (id === undefined) {
    throw new Error("Could not create that game.");
  }
  return {
    id: Number(id),
    status: "active",
    createdAt: now,
    finishedAt: null,
    moves: [],
  };
}

export async function listGames(userId: number): Promise<GameSummary[]> {
  const result = await pool.query<GameRow>(
    `SELECT id, user_id, status, created_at, finished_at
     FROM games
     WHERE user_id = $1 AND status != 'active'
     ORDER BY created_at DESC, id DESC`,
    [userId],
  );

  const summaries: GameSummary[] = [];
  for (const game of result.rows) {
    const moves = await movesForGame(Number(game.id));
    summaries.push({
      id: Number(game.id),
      status: game.status,
      createdAt: Number(game.created_at),
      finishedAt: game.finished_at === null ? null : Number(game.finished_at),
      moveCount: moves.length,
      preview: previewFrom(moves),
    });
  }
  return summaries;
}

export async function getGame(
  userId: number,
  gameId: number,
): Promise<GameDetail | null> {
  const game = await getOwnedGame(userId, gameId);
  if (!game || game.status === "active") return null;
  return detailFrom(game, await movesForGame(gameId));
}

function outcome(chess: Chess, plyCount: number): GameStatus {
  if (chess.isCheckmate()) return chess.turn() === "w" ? "loss" : "win";
  if (chess.isDraw() || reachedMoveLimit(plyCount)) return "draw";
  return "active";
}

export async function appendMove(
  userId: number,
  gameId: number,
  from: string,
  to: string,
  promotion: string | undefined,
): Promise<GameDetail | AppendFailure> {
  if (!SQUARE.test(from) || !SQUARE.test(to)) {
    return { ok: false, status: 400, message: "That move is not on the board." };
  }
  if (promotion !== undefined && !PROMOTIONS.has(promotion)) {
    return {
      ok: false,
      status: 400,
      message: "Promotion must be a queen, rook, bishop, or knight.",
    };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const game = await getOwnedGame(userId, gameId, client);
    if (!game) {
      await client.query("ROLLBACK");
      return { ok: false, status: 404, message: "That game was not found." };
    }
    if (game.status !== "active") {
      await client.query("ROLLBACK");
      return { ok: false, status: 409, message: "This game is already finished." };
    }

    const moves = await movesForGame(gameId, client);
    if (reachedMoveLimit(moves.length)) {
      await client.query("ROLLBACK");
      return { ok: false, status: 409, message: "This game is already finished." };
    }

    const chess = new Chess();
    for (const move of moves) {
      const replayed = chess.move({
        from: move.from as Square,
        to: move.to as Square,
        promotion: move.promotion ?? undefined,
      });
      if (!replayed) {
        await client.query("ROLLBACK");
        return { ok: false, status: 409, message: "This game could not be replayed." };
      }
    }

    const playedBy: PlayedBy = chess.turn() === "w" ? "user" : "bot";
    const applied = chess.move({
      from: from as Square,
      to: to as Square,
      promotion,
    });
    if (!applied) {
      await client.query("ROLLBACK");
      return { ok: false, status: 400, message: "That move is not legal in this position." };
    }

    const now = Date.now();
    await client.query(
      `INSERT INTO moves
       (game_id, ply, played_by, color, san, from_square, to_square, promotion, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        gameId,
        moves.length + 1,
        playedBy,
        applied.color,
        applied.san,
        applied.from,
        applied.to,
        applied.promotion ?? null,
        now,
      ],
    );

    const status = outcome(chess, moves.length + 1);
    if (status !== "active") {
      await client.query(
        "UPDATE games SET status = $1, finished_at = $2 WHERE id = $3",
        [status, now, gameId],
      );
      game.status = status;
      game.finished_at = now;
    }

    await client.query("COMMIT");
    return detailFrom(game, await movesForGame(gameId));
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
