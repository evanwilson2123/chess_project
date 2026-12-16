import { Chess, type Square } from "chess.js";
import { database } from "./db.js";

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

function movesForGame(gameId: number): GameMove[] {
  const rows = database
    .prepare(
      `SELECT game_id, ply, played_by, color, san, from_square, to_square, promotion
       FROM moves WHERE game_id = ? ORDER BY ply`,
    )
    .all(gameId) as MoveRow[];
  return rows.map(toMove);
}

function getOwnedGame(userId: number, gameId: number): GameRow | undefined {
  return database
    .prepare(
      `SELECT id, user_id, status, created_at, finished_at
       FROM games WHERE id = ? AND user_id = ?`,
    )
    .get(gameId, userId) as GameRow | undefined;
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

export function createGame(userId: number): GameDetail {
  const now = Date.now();
  const result = database
    .prepare(
      `INSERT INTO games (user_id, status, created_at, finished_at)
       VALUES (?, 'active', ?, NULL)`,
    )
    .run(userId, now);
  return {
    id: Number(result.lastInsertRowid),
    status: "active",
    createdAt: now,
    finishedAt: null,
    moves: [],
  };
}

export function listGames(userId: number): GameSummary[] {
  const games = database
    .prepare(
      `SELECT id, user_id, status, created_at, finished_at
       FROM games
       WHERE user_id = ? AND status != 'active'
       ORDER BY created_at DESC, id DESC`,
    )
    .all(userId) as GameRow[];

  return games.map((game) => {
    const moves = movesForGame(Number(game.id));
    return {
      id: Number(game.id),
      status: game.status,
      createdAt: Number(game.created_at),
      finishedAt: game.finished_at === null ? null : Number(game.finished_at),
      moveCount: moves.length,
      preview: previewFrom(moves),
    };
  });
}

export function getGame(userId: number, gameId: number): GameDetail | null {
  const game = getOwnedGame(userId, gameId);
  if (!game || game.status === "active") return null;
  return detailFrom(game, movesForGame(gameId));
}

function outcome(chess: Chess): GameStatus {
  if (!chess.isGameOver()) return "active";
  if (chess.isCheckmate()) return chess.turn() === "w" ? "loss" : "win";
  return "draw";
}

export function appendMove(
  userId: number,
  gameId: number,
  from: string,
  to: string,
  promotion: string | undefined,
): GameDetail | AppendFailure {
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

  database.exec("BEGIN IMMEDIATE");
  try {
    const game = getOwnedGame(userId, gameId);
    if (!game) {
      database.exec("ROLLBACK");
      return { ok: false, status: 404, message: "That game was not found." };
    }
    if (game.status !== "active") {
      database.exec("ROLLBACK");
      return { ok: false, status: 409, message: "This game is already finished." };
    }

    const moves = movesForGame(gameId);
    const chess = new Chess();
    for (const move of moves) {
      const replayed = chess.move({
        from: move.from as Square,
        to: move.to as Square,
        promotion: move.promotion ?? undefined,
      });
      if (!replayed) {
        database.exec("ROLLBACK");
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
      database.exec("ROLLBACK");
      return { ok: false, status: 400, message: "That move is not legal in this position." };
    }

    const now = Date.now();
    database
      .prepare(
        `INSERT INTO moves
         (game_id, ply, played_by, color, san, from_square, to_square, promotion, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        gameId,
        moves.length + 1,
        playedBy,
        applied.color,
        applied.san,
        applied.from,
        applied.to,
        applied.promotion ?? null,
        now,
      );

    const status = outcome(chess);
    if (status !== "active") {
      database
        .prepare("UPDATE games SET status = ?, finished_at = ? WHERE id = ?")
        .run(status, now, gameId);
      game.status = status;
      game.finished_at = now;
    }

    database.exec("COMMIT");
    return detailFrom(game, movesForGame(gameId));
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}
