import { ConfigurationError, everyApp, gatewayUrl } from "@every-app/sdk/server";
import api, { publicRouter } from "./routes";
import { handleWith } from "./lib/router";
import { SCAN_PAGE } from "./scan-page";

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "no-store",
};

function withHeaders(res: Response): Response {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) if (!out.headers.has(k)) out.headers.set(k, v);
  return out;
}

// A per-instance limiter for the public scan routes (the Express app had one for all of /api).
const buckets = new Map<string, { count: number; start: number }>();
function limited(ip: string | null, max = 30, windowMs = 60_000): boolean {
  const key = ip ?? "unknown";
  const now = Date.now();
  if (buckets.size > 5000) buckets.clear();
  const b = buckets.get(key);
  if (!b || now - b.start > windowMs) { buckets.set(key, { count: 1, start: now }); return false; }
  return ++b.count > max;
}

// everyApp() verifies the Gateway's signed identity before this runs. `user` is
// null only on the routes everyapp.config.ts declares public (the QR scan flow).
// Everything else (the React app's files) is served from the asset bundle.
export default everyApp<TileTrackerEnv>(async (request, env, _ctx, user) => {
  const path = new URL(request.url).pathname;

  if (path.startsWith("/scan/") && request.method === "GET") {
    return new Response(SCAN_PAGE, { headers: { "content-type": "text/html; charset=utf-8", ...SECURITY_HEADERS, "X-Frame-Options": "DENY" } });
  }
  if (path.startsWith("/api/scan/")) {
    if (request.method === "POST" && limited(request.headers.get("cf-connecting-ip"))) {
      return Response.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
    }
    const res = await handleWith(publicRouter, request, "/api");
    return withHeaders(res ?? Response.json({ error: "Not found" }, { status: 404 }));
  }
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  // Where the "All apps" link goes (web/GatewayBar.tsx), like the starter's AppShell.
  if (path === "/api/everyapp/gateway" && request.method === "GET") {
    let url: string | null = null;
    try {
      url = new URL(gatewayUrl(env)).origin;
    } catch (error) {
      if (!(error instanceof ConfigurationError)) throw error;
    }
    return withHeaders(Response.json({ gatewayUrl: url }));
  }
  if (path.startsWith("/api/")) {
    const res = await handleWith(api, request, "/api");
    return withHeaders(res ?? Response.json({ error: "Not found" }, { status: 404 }));
  }
  return Response.json({ error: "Not found" }, { status: 404 });
});
