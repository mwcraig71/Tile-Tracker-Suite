// ../lib/db/src/schema in SQLite (D1). Same tables, columns and Zod schemas;
// timestamps are integer milliseconds that Drizzle reads back as Dates, and
// the hidden-Tile list is a JSON array.
import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

const ts = (name: string) => integer(name, { mode: "timestamp_ms" });
const now = () => new Date();

export const equipmentTable = sqliteTable("equipment", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tileUuid: text("tile_uuid").unique(),
  qrToken: text("qr_token").notNull().unique().$defaultFn(() => crypto.randomUUID()),
  customQrCode: text("custom_qr_code"),
  rfidTag: text("rfid_tag").unique(),
  label: text("label").notNull(),
  category: text("category").notNull(),
  description: text("description"),
  serialNumber: text("serial_number"),
  notes: text("notes"),
  inServiceDate: ts("in_service_date"),
  outOfServiceDate: ts("out_of_service_date"),
  createdAt: ts("created_at").notNull().$defaultFn(now),
  updatedAt: ts("updated_at").notNull().$defaultFn(now),
});

export const qrScansTable = sqliteTable("qr_scans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  equipmentId: integer("equipment_id").notNull().references(() => equipmentTable.id, { onDelete: "cascade" }),
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
  accuracy: real("accuracy"),
  city: text("city"),
  userAgent: text("user_agent"),
  scannedAt: ts("scanned_at").notNull().$defaultFn(now),
});

export const equipmentLogsTable = sqliteTable("equipment_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  equipmentId: integer("equipment_id").notNull().references(() => equipmentTable.id, { onDelete: "cascade" }),
  logType: text("log_type").notNull(),
  logDate: ts("log_date").notNull(),
  durationMinutes: integer("duration_minutes"),
  operatorName: text("operator_name"),
  location: text("location"),
  notes: text("notes"),
  createdAt: ts("created_at").notNull().$defaultFn(now),
});

export const equipmentComponentsTable = sqliteTable("equipment_components", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  parentEquipmentId: integer("parent_equipment_id").notNull().references(() => equipmentTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  componentType: text("component_type").notNull(),
  serialNumber: text("serial_number"),
  notes: text("notes"),
  inServiceDate: ts("in_service_date"),
  outOfServiceDate: ts("out_of_service_date"),
  createdAt: ts("created_at").notNull().$defaultFn(now),
  updatedAt: ts("updated_at").notNull().$defaultFn(now),
});

export const componentLogsTable = sqliteTable("component_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  componentId: integer("component_id").notNull().references(() => equipmentComponentsTable.id, { onDelete: "cascade" }),
  logType: text("log_type").notNull(),
  logDate: ts("log_date").notNull(),
  durationMinutes: integer("duration_minutes"),
  operatorName: text("operator_name"),
  location: text("location"),
  notes: text("notes"),
  createdAt: ts("created_at").notNull().$defaultFn(now),
});

export const maintenanceSchedulesTable = sqliteTable("maintenance_schedules", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  equipmentId: integer("equipment_id").notNull().references(() => equipmentTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  frequencyDays: integer("frequency_days").notNull(),
  lastDoneDate: ts("last_done_date"),
  nextDueDate: ts("next_due_date").notNull(),
  notes: text("notes"),
  isActive: text("is_active").notNull().default("true"),
  createdAt: ts("created_at").notNull().$defaultFn(now),
  updatedAt: ts("updated_at").notNull().$defaultFn(now),
});

export const tileVisibilitySettingsTable = sqliteTable("tile_visibility_settings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  hideExisting: integer("hide_existing", { mode: "boolean" }).notNull().default(false),
  hiddenTileUuids: text("hidden_tile_uuids", { mode: "json" }).$type<string[]>().notNull().$defaultFn(() => []),
  snapshotAt: ts("snapshot_at"),
});

/** New here: the Tile cloud session, shared by every Worker instance (the Express server kept it in memory). */
export const tileSessionTable = sqliteTable("tile_session", {
  id: integer("id").primaryKey(),
  clientUuid: text("client_uuid").notNull(),
  clientEstablished: integer("client_established", { mode: "boolean" }).notNull().default(false),
  cookies: text("cookies", { mode: "json" }).$type<string[]>().notNull().$defaultFn(() => []),
  sessionExpiry: integer("session_expiry"),
  email: text("email"),
  source: text("source"),
  authFailedAt: integer("auth_failed_at"),
});

// --- Zod schemas (as in ../lib/db) ---

export const insertEquipmentSchema = createInsertSchema(equipmentTable).omit({
  id: true, qrToken: true, createdAt: true, updatedAt: true,
});
export const updateEquipmentSchema = insertEquipmentSchema.partial();
export const insertQrScanSchema = createInsertSchema(qrScansTable).omit({ id: true, scannedAt: true });
export const insertEquipmentLogSchema = createInsertSchema(equipmentLogsTable).omit({ id: true, createdAt: true });
export const insertComponentSchema = createInsertSchema(equipmentComponentsTable).omit({
  id: true, createdAt: true, updatedAt: true,
});
export const updateComponentSchema = insertComponentSchema.omit({ parentEquipmentId: true }).partial();
export const insertComponentLogSchema = createInsertSchema(componentLogsTable).omit({ id: true, createdAt: true });

export type InsertEquipment = z.infer<typeof insertEquipmentSchema>;
export type Equipment = typeof equipmentTable.$inferSelect;
