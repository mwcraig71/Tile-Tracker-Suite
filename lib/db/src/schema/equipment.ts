import { pgTable, text, serial, timestamp, doublePrecision, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { randomUUID } from "crypto";

export const equipmentTable = pgTable("equipment", {
  id: serial("id").primaryKey(),
  // Each identifier is optional; equipment can carry any combination of a
  // Tile tracker, a printable/custom QR code, and an RFID tag — all linked
  // to the same record. (qrToken is always generated so a printable QR
  // label is available, but attaching it is optional.)
  tileUuid: text("tile_uuid").unique(),
  qrToken: text("qr_token").notNull().unique().$defaultFn(() => randomUUID()),
  customQrCode: text("custom_qr_code"),
  rfidTag: text("rfid_tag").unique(),
  label: text("label").notNull(),
  category: text("category").notNull(),
  description: text("description"),
  serialNumber: text("serial_number"),
  notes: text("notes"),
  inServiceDate: timestamp("in_service_date"),
  outOfServiceDate: timestamp("out_of_service_date"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const qrScansTable = pgTable("qr_scans", {
  id: serial("id").primaryKey(),
  equipmentId: integer("equipment_id").notNull().references(() => equipmentTable.id, { onDelete: "cascade" }),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  accuracy: doublePrecision("accuracy"),
  city: text("city"),
  userAgent: text("user_agent"),
  scannedAt: timestamp("scanned_at").notNull().defaultNow(),
});

export const equipmentLogsTable = pgTable("equipment_logs", {
  id: serial("id").primaryKey(),
  equipmentId: integer("equipment_id").notNull().references(() => equipmentTable.id, { onDelete: "cascade" }),
  logType: text("log_type").notNull(),
  logDate: timestamp("log_date").notNull(),
  durationMinutes: integer("duration_minutes"),
  operatorName: text("operator_name"),
  location: text("location"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const equipmentComponentsTable = pgTable("equipment_components", {
  id: serial("id").primaryKey(),
  parentEquipmentId: integer("parent_equipment_id").notNull().references(() => equipmentTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  componentType: text("component_type").notNull(),
  serialNumber: text("serial_number"),
  notes: text("notes"),
  inServiceDate: timestamp("in_service_date"),
  outOfServiceDate: timestamp("out_of_service_date"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const componentLogsTable = pgTable("component_logs", {
  id: serial("id").primaryKey(),
  componentId: integer("component_id").notNull().references(() => equipmentComponentsTable.id, { onDelete: "cascade" }),
  logType: text("log_type").notNull(),
  logDate: timestamp("log_date").notNull(),
  durationMinutes: integer("duration_minutes"),
  operatorName: text("operator_name"),
  location: text("location"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const maintenanceSchedulesTable = pgTable("maintenance_schedules", {
  id: serial("id").primaryKey(),
  equipmentId: integer("equipment_id").notNull().references(() => equipmentTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  frequencyDays: integer("frequency_days").notNull(),
  lastDoneDate: timestamp("last_done_date"),
  nextDueDate: timestamp("next_due_date").notNull(),
  notes: text("notes"),
  isActive: text("is_active").notNull().default("true"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// --- Zod schemas ---

export const insertEquipmentSchema = createInsertSchema(equipmentTable).omit({
  id: true, qrToken: true, createdAt: true, updatedAt: true,
});

// tileUuid stays editable on update so a Tile can be linked to (or unlinked
// from) existing equipment that was created with only QR/RFID identifiers.
export const updateEquipmentSchema = insertEquipmentSchema.partial();

export const insertQrScanSchema = createInsertSchema(qrScansTable).omit({
  id: true, scannedAt: true,
});

export const insertEquipmentLogSchema = createInsertSchema(equipmentLogsTable).omit({
  id: true, createdAt: true,
});

export const insertComponentSchema = createInsertSchema(equipmentComponentsTable).omit({
  id: true, createdAt: true, updatedAt: true,
});

export const updateComponentSchema = insertComponentSchema
  .omit({ parentEquipmentId: true })
  .partial();

export const insertComponentLogSchema = createInsertSchema(componentLogsTable).omit({
  id: true, createdAt: true,
});

// --- Types ---

export type InsertEquipment = z.infer<typeof insertEquipmentSchema>;
export type UpdateEquipment = z.infer<typeof updateEquipmentSchema>;
export type Equipment = typeof equipmentTable.$inferSelect;
export type QrScan = typeof qrScansTable.$inferSelect;
export type EquipmentLog = typeof equipmentLogsTable.$inferSelect;
export type EquipmentComponent = typeof equipmentComponentsTable.$inferSelect;
export type ComponentLog = typeof componentLogsTable.$inferSelect;
export type MaintenanceSchedule = typeof maintenanceSchedulesTable.$inferSelect;
