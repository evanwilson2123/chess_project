import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import authRouter from "./authRoutes.js";
import { ensureSchema } from "./db.js";
import gameRouter from "./gameRoutes.js";

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const clientDist = fileURLToPath(new URL("../../client/dist", import.meta.url));
const clientIndex = path.join(clientDist, "index.html");
const clientReady = existsSync(clientIndex);

if (process.env.NODE_ENV === "production" && !clientReady) {
  throw new Error(`Client build not found at ${clientIndex}`);
}

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  console.log("Health check");
  res.json({ status: "ok", message: "Chess API is running" });
});

app.use("/api/auth", authRouter);
app.use("/api/games", gameRouter);

app.use("/api", (_req, res) => {
  res.status(404).json({
    error: "Not Found",
    message: "That API route does not exist.",
  });
});

if (clientReady) {
  app.use(express.static(clientDist, { index: false }));
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }
    res.sendFile(clientIndex);
  });
}

await ensureSchema();

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
