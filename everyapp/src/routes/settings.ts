import { Router } from "../lib/router";
import { setCredentialsAndSignIn, getCredentialsStatus, getTiles } from "../lib/tile-client";
import { logger } from "../lib/logger";
import {
  getTileVisibilityStatus,
  isProtectedDroneTile,
  saveTileVisibilitySnapshot,
} from "../lib/tile-visibility";

export const settingsRouter = Router();

settingsRouter.get("/credentials", async (_req, res) => {
  const status = await getCredentialsStatus();
  res.json(status);
});

settingsRouter.post("/credentials", async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };

  if (!email || typeof email !== "string" || !email.trim()) {
    res.status(400).json({ error: "email is required" });
    return;
  }
  if (!password || typeof password !== "string" || !password.trim()) {
    res.status(400).json({ error: "password is required" });
    return;
  }

  try {
    // Signs in now and keeps only the Tile session (not the password) in D1.
    await setCredentialsAndSignIn(email.trim(), password.trim());
    logger.info({ email }, "Tile credentials updated via settings");
    res.json({ ok: true, email: email.trim(), sessionActive: true });
  } catch (err) {
    logger.warn({ err }, "Tile credential test failed");
    const message = err instanceof Error ? err.message : "Authentication failed";
    res.status(401).json({ error: message });
  }
});

settingsRouter.get("/tile-visibility", async (_req, res) => {
  try {
    res.json(await getTileVisibilityStatus());
  } catch (err) {
    logger.error({ err }, "Failed to get Tile visibility settings");
    res.status(500).json({ error: "Failed to get Tile visibility settings" });
  }
});

settingsRouter.post("/tile-visibility", async (req, res) => {
  const { hideExisting } = req.body as { hideExisting?: boolean };
  if (typeof hideExisting !== "boolean") {
    res.status(400).json({ error: "hideExisting must be a boolean" });
    return;
  }

  try {
    // Snapshot only after a successful live Tile fetch. This prevents an
    // upstream/auth failure from enabling privacy mode with an empty list.
    const tileUuids = hideExisting
      ? (await getTiles())
          .filter((tile) => !isProtectedDroneTile(tile))
          .map((tile) => tile.uuid)
      : undefined;
    res.json(await saveTileVisibilitySnapshot(hideExisting, tileUuids));
  } catch (err) {
    logger.error({ err }, "Failed to update Tile visibility settings");
    res.status(502).json({
      error: hideExisting
        ? "Could not fetch current Tiles to create the privacy snapshot."
        : "Failed to update Tile visibility settings.",
    });
  }
});
