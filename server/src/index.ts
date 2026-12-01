import cors from "cors";
import express from "express";
import {
  authMiddleware,
  createSession,
  endSession,
  registerUser,
  verifyUserCredentials,
} from "./middleware/auth.js";
import type { AuthenticatedRequest } from "./middleware/auth.js";

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: "10kb" }));

type Credentials = {
  username: string;
  password: string;
};

function parseCredentials(body: unknown): Credentials | null {
  if (typeof body !== "object" || body === null) {
    return null;
  }

  const credentials = body as Record<string, unknown>;
  if (
    typeof credentials.username !== "string" ||
    typeof credentials.password !== "string"
  ) {
    return null;
  }

  return {
    username: credentials.username.trim(),
    password: credentials.password,
  };
}

app.get("/api/health", (_req, res) => {
  console.log("Health check");
  res.json({ status: "ok", message: "Chess API is running" });
});

app.post("/api/auth/register", async (req, res) => {
  const credentials = parseCredentials(req.body);
  if (!credentials) {
    res.status(400).json({ message: "Enter a username and password." });
    return;
  }

  if (!/^[A-Za-z0-9_]{3,32}$/.test(credentials.username)) {
    res.status(400).json({
      message: "Usernames must be 3–32 letters, numbers, or underscores.",
    });
    return;
  }

  if (credentials.password.length < 8 || credentials.password.length > 128) {
    res.status(400).json({ message: "Passwords must be 8–128 characters." });
    return;
  }

  const user = await registerUser(credentials.username, credentials.password);
  if (!user) {
    res.status(409).json({ message: "That username is already taken." });
    return;
  }

  createSession(user.id, req, res);
  res.status(201).json({ user });
});

app.post("/api/auth/login", async (req, res) => {
  const credentials = parseCredentials(req.body);
  if (!credentials || !credentials.username || credentials.password.length > 128) {
    res.status(400).json({ message: "Enter a valid username and password." });
    return;
  }

  const user = await verifyUserCredentials(
    credentials.username,
    credentials.password,
  );
  if (!user) {
    res.status(401).json({ message: "Username or password is incorrect." });
    return;
  }

  createSession(user.id, req, res);
  res.json({ user });
});

app.get("/api/auth/me", authMiddleware, (req, res) => {
  res.json({ user: (req as AuthenticatedRequest).auth });
});

app.post("/api/auth/logout", (req, res) => {
  endSession(req, res);
  res.status(204).end();
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
