// The bindings the app reads (everyapp.config.ts declares them; `cf workers types` writes the rest).
interface TileTrackerEnv {
  DB: D1Database;
  /** App secrets (optional): let the app sign in to Tile again by itself when a session ends. */
  TILE_EMAIL?: string;
  TILE_PASSWORD?: string;
  GATEWAY_URL?: string;
  EVERYAPP_DEV?: string;
}
