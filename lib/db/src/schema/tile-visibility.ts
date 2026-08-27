import { sql } from "drizzle-orm";
import { boolean, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tileVisibilitySettingsTable = pgTable("tile_visibility_settings", {
  id: serial("id").primaryKey(),
  hideExisting: boolean("hide_existing").notNull().default(false),
  hiddenTileUuids: text("hidden_tile_uuids")
    .array()
    .notNull()
    .default(sql`ARRAY[]::text[]`),
  snapshotAt: timestamp("snapshot_at"),
});

export const insertTileVisibilitySettingsSchema = createInsertSchema(
  tileVisibilitySettingsTable,
).omit({ id: true });

export type InsertTileVisibilitySettings = z.infer<
  typeof insertTileVisibilitySettingsSchema
>;
export type TileVisibilitySettings =
  typeof tileVisibilitySettingsTable.$inferSelect;