import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export const db = drizzle((env as unknown as TileTrackerEnv).DB, { schema });
export * from "./schema";

/**
 * Multi-row insert in batches: D1 binds at most 100 parameters a statement,
 * and Drizzle binds every column of every row.
 */
export async function insertMany<T extends import("drizzle-orm/sqlite-core").SQLiteTable>(
  table: T,
  rows: T["$inferInsert"][],
  returning = false,
): Promise<T["$inferSelect"][]> {
  const columns = Object.keys((table as unknown as Record<symbol, object>)[Symbol.for("drizzle:Columns")] ?? {}).length || 20;
  const size = Math.max(1, Math.floor(100 / columns));
  const out: T["$inferSelect"][] = [];
  for (let i = 0; i < rows.length; i += size) {
    const q = db.insert(table).values(rows.slice(i, i + size) as never);
    if (returning) out.push(...((await q.returning()) as T["$inferSelect"][]));
    else await q;
  }
  return out;
}
