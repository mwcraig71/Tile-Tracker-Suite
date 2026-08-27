import { Router } from "express";
import { getTiles, getTileHistory } from "../lib/tile-client";
import { logger } from "../lib/logger";
import { db, equipmentTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { filterVisibleTiles, isTileVisible } from "../lib/tile-visibility";

export const tilesRouter = Router();

tilesRouter.get("/", async (_req, res) => {
  try {
    const tiles = await filterVisibleTiles(await getTiles());

    // Fetch all equipment records and attach them
    const allEquipment = await db.select().from(equipmentTable);
    const equipmentByTileUuid = new Map(
      allEquipment.map((e) => [e.tileUuid, e])
    );

    const tilesWithEquipment = tiles.map((tile) => ({
      ...tile,
      equipment: equipmentByTileUuid.get(tile.uuid) ?? null,
    }));

    res.json(tilesWithEquipment);
  } catch (err) {
    logger.error({ err }, "Failed to fetch tiles");
    const message = err instanceof Error ? err.message : "Unknown error";
    if (message.includes("credentials") || message.includes("Invalid Tile")) {
      res.status(401).json({ error: "Tile authentication failed. Check your Tile account credentials in Settings." });
    } else {
      // Don't leak upstream/internal error detail to the client.
      res.status(502).json({ error: "Failed to reach the Tile service." });
    }
  }
});

tilesRouter.get("/:tileUuid/history", async (req, res) => {
  try {
    const { tileUuid } = req.params;
    if (!(await isTileVisible(tileUuid))) {
      res.status(404).json({ error: "Tile not found" });
      return;
    }
    const history = await getTileHistory(tileUuid);
    res.json(history);
  } catch (err) {
    logger.error({ err }, "Failed to fetch tile history");
    res.status(500).json({ error: "Failed to fetch tile history" });
  }
});
