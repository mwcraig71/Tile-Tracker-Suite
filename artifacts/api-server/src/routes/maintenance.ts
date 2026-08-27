import { Router } from "express";
import { db, equipmentTable, maintenanceSchedulesTable } from "@workspace/db";
import { eq, and, asc } from "drizzle-orm";
import { logger } from "../lib/logger";

export const maintenanceRouter = Router({ mergeParams: true });
export const allMaintenanceRouter = Router();

function parseDate(v: unknown): Date | null {
  if (!v) return null;
  const d = new Date(v as string);
  return isNaN(d.getTime()) ? null : d;
}

function calcNextDue(lastDone: Date | null, frequencyDays: number): Date {
  const base = lastDone ?? new Date();
  const next = new Date(base);
  next.setDate(next.getDate() + frequencyDays);
  return next;
}

// GET /api/equipment/:id/maintenance
maintenanceRouter.get("/", async (req, res) => {
  try {
    const equipmentId = Number((req.params as unknown as { id: string }).id);
    const rows = await db
      .select()
      .from(maintenanceSchedulesTable)
      .where(eq(maintenanceSchedulesTable.equipmentId, equipmentId))
      .orderBy(asc(maintenanceSchedulesTable.nextDueDate));
    res.json(rows);
  } catch (err) {
    logger.error({ err }, "Failed to list maintenance schedules");
    res.status(500).json({ error: "Failed to list maintenance schedules" });
  }
});

// POST /api/equipment/:id/maintenance
maintenanceRouter.post("/", async (req, res) => {
  try {
    const equipmentId = Number((req.params as unknown as { id: string }).id);
    const { title, description, frequencyDays, lastDoneDate, nextDueDate, notes } = req.body;
    if (!title || !frequencyDays) {
      res.status(400).json({ error: "title and frequencyDays are required" });
      return;
    }
    const parsedLast = parseDate(lastDoneDate);
    const parsedNext = parseDate(nextDueDate) ?? calcNextDue(parsedLast, Number(frequencyDays));
    const [row] = await db.insert(maintenanceSchedulesTable).values({
      equipmentId,
      title,
      description: description || null,
      frequencyDays: Number(frequencyDays),
      lastDoneDate: parsedLast,
      nextDueDate: parsedNext,
      notes: notes || null,
      isActive: "true",
    }).returning();
    res.status(201).json(row);
  } catch (err) {
    logger.error({ err }, "Failed to create maintenance schedule");
    res.status(500).json({ error: "Failed to create maintenance schedule" });
  }
});

// PUT /api/equipment/:id/maintenance/:scheduleId
maintenanceRouter.put("/:scheduleId", async (req, res) => {
  try {
    const equipmentId = Number((req.params as unknown as { id: string }).id);
    const scheduleId = Number(req.params.scheduleId);
    const { title, description, frequencyDays, lastDoneDate, nextDueDate, notes, isActive } = req.body;
    const parsedLast = parseDate(lastDoneDate);
    const parsedFreq = frequencyDays ? Number(frequencyDays) : undefined;
    const parsedNext = parseDate(nextDueDate) ??
      (parsedFreq ? calcNextDue(parsedLast, parsedFreq) : undefined);

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description || null;
    if (parsedFreq !== undefined) updates.frequencyDays = parsedFreq;
    if (parsedLast !== undefined) updates.lastDoneDate = parsedLast;
    if (parsedNext !== undefined) updates.nextDueDate = parsedNext;
    if (notes !== undefined) updates.notes = notes || null;
    if (isActive !== undefined) updates.isActive = String(isActive);

    const [row] = await db
      .update(maintenanceSchedulesTable)
      .set(updates)
      .where(and(
        eq(maintenanceSchedulesTable.id, scheduleId),
        eq(maintenanceSchedulesTable.equipmentId, equipmentId),
      ))
      .returning();
    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    res.json(row);
  } catch (err) {
    logger.error({ err }, "Failed to update maintenance schedule");
    res.status(500).json({ error: "Failed to update maintenance schedule" });
  }
});

// POST /api/equipment/:id/maintenance/:scheduleId/complete
maintenanceRouter.post("/:scheduleId/complete", async (req, res) => {
  try {
    const equipmentId = Number((req.params as unknown as { id: string }).id);
    const scheduleId = Number(req.params.scheduleId);
    const doneDateRaw = req.body?.doneDate;
    const doneDate = parseDate(doneDateRaw) ?? new Date();

    const existing = await db
      .select()
      .from(maintenanceSchedulesTable)
      .where(and(
        eq(maintenanceSchedulesTable.id, scheduleId),
        eq(maintenanceSchedulesTable.equipmentId, equipmentId),
      ))
      .limit(1);
    if (!existing[0]) { res.status(404).json({ error: "Not found" }); return; }

    const nextDue = calcNextDue(doneDate, existing[0].frequencyDays);
    const [row] = await db
      .update(maintenanceSchedulesTable)
      .set({ lastDoneDate: doneDate, nextDueDate: nextDue, updatedAt: new Date() })
      .where(eq(maintenanceSchedulesTable.id, scheduleId))
      .returning();
    res.json(row);
  } catch (err) {
    logger.error({ err }, "Failed to complete maintenance schedule");
    res.status(500).json({ error: "Failed to complete maintenance schedule" });
  }
});

// DELETE /api/equipment/:id/maintenance/:scheduleId
maintenanceRouter.delete("/:scheduleId", async (req, res) => {
  try {
    const equipmentId = Number((req.params as unknown as { id: string }).id);
    const scheduleId = Number(req.params.scheduleId);
    await db.delete(maintenanceSchedulesTable).where(and(
      eq(maintenanceSchedulesTable.id, scheduleId),
      eq(maintenanceSchedulesTable.equipmentId, equipmentId),
    ));
    res.status(204).send();
  } catch (err) {
    logger.error({ err }, "Failed to delete maintenance schedule");
    res.status(500).json({ error: "Failed to delete maintenance schedule" });
  }
});

// GET /api/maintenance/upcoming  — all schedules across all equipment, joined with equipment label
allMaintenanceRouter.get("/upcoming", async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: maintenanceSchedulesTable.id,
        equipmentId: maintenanceSchedulesTable.equipmentId,
        title: maintenanceSchedulesTable.title,
        description: maintenanceSchedulesTable.description,
        frequencyDays: maintenanceSchedulesTable.frequencyDays,
        lastDoneDate: maintenanceSchedulesTable.lastDoneDate,
        nextDueDate: maintenanceSchedulesTable.nextDueDate,
        notes: maintenanceSchedulesTable.notes,
        isActive: maintenanceSchedulesTable.isActive,
        equipmentLabel: equipmentTable.label,
        equipmentCategory: equipmentTable.category,
        equipmentSerial: equipmentTable.serialNumber,
      })
      .from(maintenanceSchedulesTable)
      .innerJoin(equipmentTable, eq(maintenanceSchedulesTable.equipmentId, equipmentTable.id))
      .where(eq(maintenanceSchedulesTable.isActive, "true"))
      .orderBy(asc(maintenanceSchedulesTable.nextDueDate));
    res.json(rows);
  } catch (err) {
    logger.error({ err }, "Failed to list upcoming maintenance");
    res.status(500).json({ error: "Failed to list upcoming maintenance" });
  }
});
