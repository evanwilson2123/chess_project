import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { pool } from "./db.js";

const SESSION_COOKIE = "chess_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
const PASSWORD_HASH_BYTES = 64;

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

async function findUser(username: string): Promise<UserRow | undefined> {
  const result = await pool.query<UserRow>(
    `SELECT id, username, username_normalized, password_salt, password_hash
     FROM users WHERE username_normalized = $1`,
    [username.trim().toLowerCase()],
  );
  return result.rows[0];
}

export async function registerUser(
  username: string,
  password: string,
): Promise<AuthUser | null> {
  const salt = randomBytes(16);
  const passwordHash = await derivePasswordHash(password, salt);
  const result = await pool.query<{ id: number; username: string }>(
    `INSERT INTO users
     (username, username_normalized, password_salt, password_hash, created_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (username_normalized) DO NOTHING
     RETURNING id, username`,
    [
      username,
      username.toLowerCase(),
      salt.toString("hex"),
      passwordHash.toString("hex"),
      Date.now(),
    ],
  );

  const user = result.rows[0];
  if (!user) {
    return null;
  }

  return { id: Number(user.id), username: user.username };
}

export async function verifyUserCredentials(
  username: string,
  password: string,
): Promise<AuthUser | null> {
  const user = await findUser(username);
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

async function deleteSession(req: Request): Promise<void> {
  const token = sessionTokenFromRequest(req);
  if (token) {
    await pool.query("DELETE FROM sessions WHERE token_hash = $1", [
      hashSessionToken(token),
    ]);
  }
}

export async function createSession(
  userId: number,
  req: Request,
  res: Response,
): Promise<void> {
  await deleteSession(req);

  const token = randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;

  await pool.query("DELETE FROM sessions WHERE expires_at <= $1", [Date.now()]);
  await pool.query(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)",
    [hashSessionToken(token), userId, expiresAt],
  );

  setSessionCookie(res, token, SESSION_TTL_SECONDS);
}

export async function endSession(req: Request, res: Response): Promise<void> {
  await deleteSession(req);
  setSessionCookie(res, "", 0);
}

async function getSessionUser(req: Request): Promise<AuthUser | null> {
  const token = sessionTokenFromRequest(req);
  if (!token) {
    return null;
  }

  const result = await pool.query<{ id: number; username: string }>(
    `SELECT users.id, users.username
     FROM sessions
     JOIN users ON users.id = sessions.user_id
     WHERE sessions.token_hash = $1 AND sessions.expires_at > $2`,
    [hashSessionToken(token), Date.now()],
  );
  const user = result.rows[0];

  return user ? { id: Number(user.id), username: user.username } : null;
}

export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      res.status(401).json({
        error: "Unauthorized",
        message: "Sign in to access this resource.",
      });
      return;
    }

    (req as AuthenticatedRequest).auth = user;
    next();
  } catch (error) {
    next(error);
  }
};

export { authMiddleware as authenticate, authMiddleware as requireAuth };
export default authMiddleware;
