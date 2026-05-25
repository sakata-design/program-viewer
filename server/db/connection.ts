import { drizzle } from "drizzle-orm/mysql2";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
// Retries on each call if the previous attempt failed.
export async function getDb() {
  if (_db) return _db;
  if (!process.env.DATABASE_URL) return null;

  try {
    _db = drizzle(process.env.DATABASE_URL);
  } catch (error) {
    console.error("[Database] Failed to connect:", error);
    _db = null;
  }
  return _db;
}
