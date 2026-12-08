// The Tile cloud client from ../artifacts/api-server/src/lib/tile-client.ts, for a Worker.
// The Express server kept the session cookies, expiry and the credential override in
// memory. Worker instances come and go, so that state lives in D1 (table tile_session),
// shared by every instance. The password is never stored: the Settings form signs in
// once and keeps only the session; TILE_EMAIL / TILE_PASSWORD (app secrets) let the
// app sign in again by itself when a session ends.
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { db, tileSessionTable } from "../db";
import { logger } from "./logger";

const API_BASE = "https://production.tile-api.com/api/v1";
const DEFAULT_API_VERSION = "1.0";
const DEFAULT_APP_ID = "ios-tile-production";
const DEFAULT_APP_VERSION = "2.89.1.4774";
const DEFAULT_USER_AGENT = "Tile/4774 CFNetwork/1312 Darwin/21.0.0";
const ROW_ID = 1;

interface TileState {
  tile_id: string;
}

interface TileApiResult {
  result: {
    tile_uuid: string;
    name: string;
    tile_type: string;
    archetype: string;
    is_dead: boolean;
    firmware_version: string;
    hw_version: string;
    last_tile_state?: {
      latitude: number;
      longitude: number;
      altitude: number;
      h_accuracy: number;
      timestamp: number;
      lost_timestamp: number;
      is_lost: boolean;
    };
  };
}

interface HistoryEntry {
  latitude: number;
  longitude: number;
  altitude: number;
  h_accuracy: number;
  timestamp: number;
}

/** Tile timestamps are seconds on some endpoints and ms on others: normalize to ms. */
function toEpochMs(ts: number): number {
  return ts < 1e12 ? ts * 1000 : ts;
}

// Circuit breaker: after a 401, stop retrying for AUTH_BACKOFF_MS (shared through D1).
const AUTH_BACKOFF_MS = 5 * 60 * 1000;

type SessionRow = typeof tileSessionTable.$inferSelect;

function envCreds(): { email: string; password: string } | null {
  const e = env as unknown as TileTrackerEnv;
  return e.TILE_EMAIL && e.TILE_PASSWORD ? { email: e.TILE_EMAIL, password: e.TILE_PASSWORD } : null;
}

async function loadState(): Promise<SessionRow> {
  const [row] = await db.select().from(tileSessionTable).where(eq(tileSessionTable.id, ROW_ID)).limit(1);
  if (row) return row;
  const fresh = { id: ROW_ID, clientUuid: crypto.randomUUID(), clientEstablished: false, cookies: [], sessionExpiry: null, email: null, source: null, authFailedAt: null };
  await db.insert(tileSessionTable).values(fresh).onConflictDoNothing();
  const [again] = await db.select().from(tileSessionTable).where(eq(tileSessionTable.id, ROW_ID)).limit(1);
  return again ?? fresh;
}

async function saveState(state: SessionRow): Promise<void> {
  const { id: _id, ...rest } = state;
  await db.update(tileSessionTable).set(rest).where(eq(tileSessionTable.id, ROW_ID));
}

function getHeaders(state: SessionRow, extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    "User-Agent": DEFAULT_USER_AGENT,
    "tile_api_version": DEFAULT_API_VERSION,
    "tile_app_id": DEFAULT_APP_ID,
    "tile_app_version": DEFAULT_APP_VERSION,
    "tile_client_uuid": state.clientUuid,
    ...extra,
  };
  if (state.cookies.length > 0) headers["Cookie"] = state.cookies.join("; ");
  return headers;
}

async function tileRequest(
  state: SessionRow,
  method: string,
  endpoint: string,
  body?: Record<string, string>,
): Promise<unknown> {
  const url = endpoint.startsWith("http") ? endpoint : `${API_BASE}/${endpoint}`;
  const headers = getHeaders(state, body ? { "Content-Type": "application/x-www-form-urlencoded" } : {});
  const options: RequestInit = { method: method.toUpperCase(), headers, redirect: "follow" };
  if (body) options.body = new URLSearchParams(body).toString();

  const resp = await fetch(url, options);

  // One entry per Set-Cookie header (get("set-cookie") comma-folds them).
  for (const cookieFull of resp.headers.getSetCookie()) {
    const cookiePart = cookieFull.split(";")[0]?.trim();
    if (!cookiePart || !cookiePart.includes("=")) continue;
    const [key] = cookiePart.split("=");
    state.cookies = state.cookies.filter((c) => !c.startsWith(key + "="));
    state.cookies.push(cookiePart);
  }

  if (!resp.ok) {
    const text = await resp.text();
    logger.warn({ status: resp.status, url }, "Tile API error response");
    if (resp.status === 401) {
      state.authFailedAt = Date.now();
      state.sessionExpiry = null;
      await saveState(state);
      throw new Error("Invalid Tile credentials");
    }
    throw new Error(`Tile API error ${resp.status}: ${text.slice(0, 200)}`);
  }
  return resp.json();
}

/** Signs in to Tile and keeps the session (never the password). */
async function signIn(state: SessionRow, email: string, password: string, source: "override" | "env"): Promise<void> {
  state.sessionExpiry = null;
  state.cookies = [];
  if (!state.clientEstablished) {
    await tileRequest(state, "put", `clients/${state.clientUuid}`, {
      app_id: DEFAULT_APP_ID,
      app_version: DEFAULT_APP_VERSION,
      locale: "en-US",
    });
    state.clientEstablished = true;
    logger.info("Tile client established");
  }
  const resp = (await tileRequest(state, "post", `clients/${state.clientUuid}/sessions`, { email, password })) as {
    result: { session_expiration_timestamp: number };
  };
  state.sessionExpiry = toEpochMs(resp.result.session_expiration_timestamp);
  state.email = email;
  state.source = source;
  state.authFailedAt = null;
  await saveState(state);
  logger.info({ expires: state.sessionExpiry, cookies: state.cookies.length }, "Tile session initialized");
}

/** Settings → Tile Account: sign in with these and keep the session. */
export async function setCredentialsAndSignIn(email: string, password: string): Promise<void> {
  const state = await loadState();
  state.authFailedAt = null;
  await signIn(state, email, password, "override");
}

/** Signs in again with the app secrets, if there are any (the old initSession()). */
export async function initSession(): Promise<void> {
  const creds = envCreds();
  if (!creds) {
    throw new Error("Tile credentials are not configured. Enter your email and password in Settings.");
  }
  await signIn(await loadState(), creds.email, creds.password, "env");
}

export async function getCredentialsStatus(): Promise<{
  configured: boolean;
  email: string | null;
  source: "override" | "env" | "none";
  sessionActive: boolean;
  authError: boolean;
  authErrorRetrySec: number | null;
}> {
  const state = await loadState();
  const sessionActive = !!(state.sessionExpiry && state.sessionExpiry > Date.now());
  const authError = !!(state.authFailedAt && Date.now() - state.authFailedAt < AUTH_BACKOFF_MS);
  const authErrorRetrySec = authError && state.authFailedAt
    ? Math.ceil((AUTH_BACKOFF_MS - (Date.now() - state.authFailedAt)) / 1000)
    : null;
  const creds = envCreds();
  if (sessionActive && state.source === "override") {
    return { configured: true, email: state.email, source: "override", sessionActive, authError, authErrorRetrySec };
  }
  if (creds) {
    return { configured: true, email: creds.email, source: "env", sessionActive, authError, authErrorRetrySec };
  }
  return { configured: false, email: state.email, source: "none", sessionActive: false, authError, authErrorRetrySec };
}

async function ensureSession(): Promise<SessionRow> {
  const state = await loadState();
  if (state.authFailedAt && Date.now() - state.authFailedAt < AUTH_BACKOFF_MS) {
    const waitSec = Math.ceil((AUTH_BACKOFF_MS - (Date.now() - state.authFailedAt)) / 1000);
    throw new Error(`Tile credentials are invalid. Retrying in ${waitSec}s to avoid account lockout. Update your credentials in Settings.`);
  }
  if (!state.sessionExpiry || state.sessionExpiry <= Date.now()) {
    const creds = envCreds();
    if (!creds) {
      throw new Error("Tile credentials are not configured. Enter your email and password in Settings.");
    }
    await signIn(state, creds.email, creds.password, "env");
  }
  return state;
}

export interface TileDevice {
  uuid: string;
  name: string;
  kind: string;
  archetype: string;
  latitude: number | null;
  longitude: number | null;
  altitude: number | null;
  accuracy: number | null;
  lastSeen: string | null;
  lost: boolean;
  dead: boolean;
  firmwareVersion: string;
  hardwareVersion: string;
}

export async function getTiles(): Promise<TileDevice[]> {
  const state = await ensureSession();
  const statesResp = (await tileRequest(state, "get", "tiles/tile_states")) as { result: TileState[] };
  const tileIds = statesResp.result.map((t) => t.tile_id);

  const details = await Promise.allSettled(tileIds.map((id) => tileRequest(state, "get", `tiles/${id}`)));
  const tiles: TileDevice[] = [];
  for (const result of details) {
    if (result.status === "rejected") {
      logger.warn({ reason: String(result.reason) }, "Failed to fetch tile detail");
      continue;
    }
    const r = (result.value as TileApiResult).result;
    const s = r.last_tile_state;
    tiles.push({
      uuid: r.tile_uuid,
      name: r.name,
      kind: r.tile_type,
      archetype: r.archetype,
      latitude: s ? s.latitude : null,
      longitude: s ? s.longitude : null,
      altitude: s ? s.altitude : null,
      accuracy: s ? s.h_accuracy : null,
      lastSeen: s ? new Date(toEpochMs(s.timestamp)).toISOString() : null,
      lost: s ? s.is_lost : true,
      dead: r.is_dead,
      firmwareVersion: r.firmware_version,
      hardwareVersion: r.hw_version,
    });
  }
  return tiles;
}

export interface LocationPoint {
  latitude: number;
  longitude: number;
  altitude: number | null;
  accuracy: number | null;
  timestamp: string;
}

export async function getTileHistory(tileUuid: string): Promise<LocationPoint[]> {
  const state = await ensureSession();
  const endTs = Date.now();
  const startTs = endTs - 7 * 24 * 60 * 60 * 1000;
  try {
    const resp = (await tileRequest(
      state,
      "get",
      `tiles/location/history/${encodeURIComponent(tileUuid)}?aggregation=false&start_ts=${startTs}&end_ts=${endTs}`,
    )) as { result: HistoryEntry[] };
    if (!resp.result || !Array.isArray(resp.result)) return [];
    return resp.result.map((entry) => ({
      latitude: entry.latitude,
      longitude: entry.longitude,
      altitude: entry.altitude ?? null,
      accuracy: entry.h_accuracy ?? null,
      timestamp: new Date(toEpochMs(entry.timestamp)).toISOString(),
    }));
  } catch (err) {
    logger.warn({ tileUuid, err: String(err) }, "Could not fetch tile history");
    return [];
  }
}
