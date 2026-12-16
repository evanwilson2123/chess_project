import { Router } from "express";
import {
  authMiddleware,
  createSession,
  endSession,
  registerUser,
  verifyUserCredentials,
  type AuthenticatedRequest,
} from "./auth.js";

const router = Router();

const USERNAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{2,31}$/;

function readCredentials(
  body: unknown,
): { username: string; password: string } | { error: string } {
  if (body === null || typeof body !== "object") {
    return { error: "Username and password are required." };
  }

  const { username, password } = body as {
    username?: unknown;
    password?: unknown;
  };

  if (typeof username !== "string" || typeof password !== "string") {
    return { error: "Username and password are required." };
  }

  const trimmedUsername = username.trim();
  if (!USERNAME_PATTERN.test(trimmedUsername)) {
    return {
      error:
        "Username must be 3–32 characters and use letters, numbers, dots, hyphens, or underscores.",
    };
  }

  if (password.length < 8 || password.length > 128) {
    return { error: "Password must be 8–128 characters." };
  }

  return { username: trimmedUsername, password };
}

router.post("/register", async (req, res) => {
  const credentials = readCredentials(req.body);
  if ("error" in credentials) {
    res.status(400).json({ error: "Bad Request", message: credentials.error });
    return;
  }

  const user = await registerUser(credentials.username, credentials.password);
  if (!user) {
    res.status(409).json({
      error: "Conflict",
      message: "That username is already taken.",
    });
    return;
  }

  await createSession(user.id, req, res);
  res.status(201).json({ user });
});

router.post("/login", async (req, res) => {
  const credentials = readCredentials(req.body);
  if ("error" in credentials) {
    res.status(400).json({ error: "Bad Request", message: credentials.error });
    return;
  }

  const user = await verifyUserCredentials(
    credentials.username,
    credentials.password,
  );
  if (!user) {
    res.status(401).json({
      error: "Unauthorized",
      message: "Incorrect username or password.",
    });
    return;
  }

  await createSession(user.id, req, res);
  res.json({ user });
});

router.post("/logout", async (req, res) => {
  await endSession(req, res);
  res.status(204).end();
});

router.get("/me", authMiddleware, (req, res) => {
  res.json({ user: (req as AuthenticatedRequest).auth });
});

export default router;
