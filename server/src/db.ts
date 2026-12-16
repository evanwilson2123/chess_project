import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import pg from "pg";

config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });
config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const { Pool, types } = pg;

types.setTypeParser(20, (value) => Number(value));

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set.");
}

const local = /localhost|127\.0\.0\.1/.test(databaseUrl);

export const pool = new Pool({
  connectionString: databaseUrl,
  ssl: local ? undefined : { rejectUnauthorized: false },
});

export async function ensureSchema(): Promise<void> {
  const schemaPath = fileURLToPath(new URL("../schema.sql", import.meta.url));
  const schema = readFileSync(schemaPath, "utf8");
  await pool.query(schema);
}
