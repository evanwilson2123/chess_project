import cors from "cors";
import express from "express";
import authRouter from "./authRoutes.js";
import gameRouter from "./gameRoutes.js";

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  console.log("Health check");
  res.json({ status: "ok", message: "Chess API is running" });
});

app.use("/api/auth", authRouter);
app.use("/api/games", gameRouter);

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
