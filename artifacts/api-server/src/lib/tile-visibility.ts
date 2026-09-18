import { db, tileVisibilitySettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import type { TileDevice } from "./tile-client";

const SETTINGS_ID = 1;
const PROTECTED_DRONE_COLORS = new Set(["red", "blue", "green", "yellow"]);

export function isProtectedDroneTile(tile: Pick<TileDevice, "name">): boolean {
  const normalizedName = tile.name.trim().toLowerCase();
  if (PROTECTED_DRONE_COLORS.has(normalizedName)) return true;

  const words = new Set(normalizedName.split(/[^a-z]+/).filter(Boolean));
  const hasColor = Array.from(PROTECTED_DRONE_COLORS).some((color) =>
    words.has(color)
    || new RegExp(`^${color}\\d*(?:[^a-z]|$)`).test(normalizedName),
  );
  const isDroneLabel = words.has("drone") || normalizedName.includes("skydio");

  return hasColor && isDroneLabel;
}

export interface TileVisibilityStatus {
  hideExisting: boolean;
  hiddenTileCount: number;
  snapshotAt: string | null;
}

async function ensureSettingsRow() {
  await db
    .insert(tileVisibilitySettingsTable)
    .values({ id: SETTINGS_ID })
    .onConflictDoNothing();

  const [settings] = await db
    .select()
    .from(tileVisibilitySettingsTable)
    .where(eq(tileVisibilitySettingsTable.id, SETTINGS_ID))
    .limit(1);

  if (!settings) {
    throw new Error("Tile visibility settings could not be initialized.");
  }

  return settings;
}

export async function getTileVisibilityStatus(): Promise<TileVisibilityStatus> {
  const settings = await ensureSettingsRow();
  return {
    hideExisting: settings.hideExisting,
    hiddenTileCount: settings.hiddenTileUuids.length,
    snapshotAt: settings.snapshotAt?.toISOString() ?? null,
  };
}

export async function saveTileVisibilitySnapshot(
  hideExisting: boolean,
  tileUuids?: string[],
): Promise<TileVisibilityStatus> {
  const current = await ensureSettingsRow();
  const hiddenTileUuids = hideExisting
    ? Array.from(new Set(tileUuids ?? current.hiddenTileUuids))
    : current.hiddenTileUuids;

  await db
    .update(tileVisibilitySettingsTable)
    .set({
      hideExisting,
      hiddenTileUuids,
      snapshotAt: hideExisting ? new Date() : current.snapshotAt,
    })
    .where(eq(tileVisibilitySettingsTable.id, SETTINGS_ID));

  return getTileVisibilityStatus();
}

export async function filterVisibleTiles(
  tiles: TileDevice[],
): Promise<TileDevice[]> {
  const settings = await ensureSettingsRow();
  if (!settings.hideExisting) return tiles;

  const protectedTileUuids = new Set(
    tiles.filter(isProtectedDroneTile).map((tile) => tile.uuid),
  );
  const hiddenTileUuids = new Set(
    settings.hiddenTileUuids.filter((uuid) => !protectedTileUuids.has(uuid)),
  );

  // Repair snapshots created before the protected drone exception existed.
  // Once removed from the hidden list, these four drone Tiles stay visible.
  if (hiddenTileUuids.size !== settings.hiddenTileUuids.length) {
    await db
      .update(tileVisibilitySettingsTable)
      .set({ hiddenTileUuids: Array.from(hiddenTileUuids) })
      .where(eq(tileVisibilitySettingsTable.id, SETTINGS_ID));
  }

  return tiles.filter((tile) => !hiddenTileUuids.has(tile.uuid));
}

export async function isTileVisible(tileUuid: string): Promise<boolean> {
  const settings = await ensureSettingsRow();
  return !settings.hideExisting || !settings.hiddenTileUuids.includes(tileUuid);
}