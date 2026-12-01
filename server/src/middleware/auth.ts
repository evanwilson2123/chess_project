import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import type { NextFunction, Request, Response } from "express";

const SESSION_COOKIE = "chess_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
const PASSWORD_HASH_BYTES = 64;
const databasePath =
  process.env.CHESS_DB_PATH ??
  fileURLToPath(new URL("../../data/chess.sqlite", import.meta.url));

if (databasePath !== ":memory:") {
  mkdirSync(dirname(databasePath), { recursive: true });
}

const database = new DatabaseSync(databasePath);

database.exec(`
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL,
    username_normalized TEXT NOT NULL UNIQUE,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_expires_at ON sessions(expires_at);
`);

export type AuthUser = {
  id: number;
  username: string;
};

type UserRow = {
  id: number;
  username: string;
  username_normalized: string;
  password_salt: string;
  password_hash: string;
};

export type AuthenticatedRequest = Request & {
  auth: AuthUser;
};

function derivePasswordHash(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(
      password,
      salt,
      PASSWORD_HASH_BYTES,
      { N: 32_768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, derivedKey) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(derivedKey);
      },
    );
  });
}

function findUser(username: string): UserRow | undefined {
  return database
    .prepare(
      `SELECT id, username, username_normalized, password_salt, password_hash
       FROM users WHERE username_normalized = ?`,
    )
    .get(username.trim().toLowerCase()) as UserRow | undefined;
}

export async function registerUser(
  username: string,
  password: string,
): Promise<AuthUser | null> {
  const salt = randomBytes(16);
  const passwordHash = await derivePasswordHash(password, salt);
  const result = database
    .prepare(
      `INSERT OR IGNORE INTO users
       (username, username_normalized, password_salt, password_hash, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(
      username,
      username.toLowerCase(),
      salt.toString("hex"),
      passwordHash.toString("hex"),
      Date.now(),
    );

  if (result.changes === 0) {
    return null;
  }

  return { id: Number(result.lastInsertRowid), username };
}

export async function verifyUserCredentials(
  username: string,
  password: string,
): Promise<AuthUser | null> {
  const user = findUser(username);
  const salt = user ? Buffer.from(user.password_salt, "hex") : Buffer.alloc(16);
  const passwordHash = await derivePasswordHash(password, salt);
  const expectedHash = user
    ? Buffer.from(user.password_hash, "hex")
    : Buffer.alloc(PASSWORD_HASH_BYTES);
  const matches =
    passwordHash.length === expectedHash.length &&
    timingSafeEqual(passwordHash, expectedHash);

  if (!user || !matches) {
    return null;
  }

  return { id: Number(user.id), username: user.username };
}

function sessionTokenFromRequest(req: Request): string | null {
  const cookie = req.headers.cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  const token = cookie?.slice(SESSION_COOKIE.length + 1);

  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function setSessionCookie(res: Response, token: string, maxAge: number): void {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`,
  );
}

function deleteSession(req: Request): void {
  const token = sessionTokenFromRequest(req);
  if (token) {
    database
      .prepare("DELETE FROM sessions WHERE token_hash = ?")
      .run(hashSessionToken(token));
  }
}

export function createSession(
  userId: number,
  req: Request,
  res: Response,
): void {
  deleteSession(req);

  const token = randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;

  database
    .prepare("DELETE FROM sessions WHERE expires_at <= ?")
    .run(Date.now());
  database
    .prepare(
      "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
    )
    .run(hashSessionToken(token), userId, expiresAt);

  setSessionCookie(res, token, SESSION_TTL_SECONDS);
}

export function endSession(req: Request, res: Response): void {
  deleteSession(req);
  setSessionCookie(res, "", 0);
}

function getSessionUser(req: Request): AuthUser | null {
  const token = sessionTokenFromRequest(req);
  if (!token) {
    return null;
  }

  const user = database
    .prepare(
      `SELECT users.id, users.username
       FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ? AND sessions.expires_at > ?`,
    )
    .get(hashSessionToken(token), Date.now()) as
    | { id: number; username: string }
    | undefined;

  return user ? { id: Number(user.id), username: user.username } : null;
}

export const authMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const user = getSessionUser(req);
  if (!user) {
    res.status(401).json({
      error: "Unauthorized",
      message: "Sign in to access this resource.",
    });
    return;
  }

  (req as AuthenticatedRequest).auth = user;
  next();
};

export { authMiddleware as authenticate, authMiddleware as requireAuth };
export default authMiddleware;
