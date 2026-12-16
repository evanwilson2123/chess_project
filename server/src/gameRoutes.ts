import { Router } from "express";
import { authMiddleware, type AuthenticatedRequest } from "./auth.js";
import { appendMove, createGame, getGame, listGames } from "./games.js";

const router = Router();

function userId(req: Parameters<typeof authMiddleware>[0]): number {
  return (req as AuthenticatedRequest).auth.id;
}

function readGameId(value: string | string[] | undefined): number | null {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

router.post("/", authMiddleware, async (req, res) => {
  const game = await createGame(userId(req));
  res.status(201).json({ game });
});

router.get("/", authMiddleware, async (req, res) => {
  res.json({ games: await listGames(userId(req)) });
});

router.get("/:id", authMiddleware, async (req, res) => {
  const id = readGameId(req.params.id);
  if (id === null) {
    res.status(400).json({ error: "Bad Request", message: "That game id is not valid." });
    return;
  }
  const game = await getGame(userId(req), id);
  if (!game) {
    res.status(404).json({ error: "Not Found", message: "That game was not found." });
    return;
  }
  res.json({ game });
});

router.post("/:id/moves", authMiddleware, async (req, res) => {
  const id = readGameId(req.params.id);
  if (id === null) {
    res.status(400).json({ error: "Bad Request", message: "That game id is not valid." });
    return;
  }

  const body = req.body as { from?: unknown; to?: unknown; promotion?: unknown };
  if (typeof body?.from !== "string" || typeof body.to !== "string") {
    res.status(400).json({ error: "Bad Request", message: "A from square and to square are required." });
    return;
  }
  const promotion =
    body.promotion === undefined || body.promotion === null
      ? undefined
      : typeof body.promotion === "string"
        ? body.promotion
        : "";

  if (promotion === "") {
    res.status(400).json({
      error: "Bad Request",
      message: "Promotion must be a queen, rook, bishop, or knight.",
    });
    return;
  }

  try {
    const result = await appendMove(userId(req), id, body.from, body.to, promotion);
    if ("ok" in result) {
      res.status(result.status).json({ error: "Request failed", message: result.message });
      return;
    }
    res.status(201).json({ game: result });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Internal Server Error",
      message: "Could not save that move.",
    });
  }
});

export default router;
