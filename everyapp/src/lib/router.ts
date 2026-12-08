// A small Express-style router for the Worker, so the Express routes in
// ../artifacts/api-server port with their handlers unchanged: req.params,
// req.query, req.body, req.headers, res.status().json(), res.send().
type Params = Record<string, string>;
export interface Request {
  method: string;
  path: string;
  params: Params;
  query: Record<string, string>;
  body: any;
  headers: Record<string, string | undefined>;
  ip: string | undefined;
}
export interface Response {
  statusCode: number;
  status(code: number): Response;
  json(body: unknown): void;
  send(body?: string): void;
  setHeader(name: string, value: string): void;
}
type Handler = (req: Request, res: Response) => unknown | Promise<unknown>;
type Layer =
  | { kind: "route"; method: string; pattern: string; handler: Handler }
  | { kind: "mount"; pattern: string; router: RouterImpl };

/** "/equipment/:id" against "/equipment/7": params, or null. Prefix match when `prefix`. */
function match(pattern: string, path: string, prefix: boolean): { params: Params; rest: string } | null {
  const want = pattern.split("/").filter(Boolean);
  const have = path.split("/").filter(Boolean);
  if (have.length < want.length || (!prefix && have.length !== want.length)) return null;
  const params: Params = {};
  for (let i = 0; i < want.length; i++) {
    if (want[i].startsWith(":")) params[want[i].slice(1)] = decodeURIComponent(have[i]);
    else if (want[i] !== have[i]) return null;
  }
  return { params, rest: "/" + have.slice(want.length).join("/") };
}

export class RouterImpl {
  private layers: Layer[] = [];
  constructor(_opts?: { mergeParams?: boolean }) {}
  private add(method: string, pattern: string, handler: Handler) {
    this.layers.push({ kind: "route", method, pattern, handler });
  }
  get(p: string, h: Handler) { this.add("GET", p, h); }
  post(p: string, h: Handler) { this.add("POST", p, h); }
  put(p: string, h: Handler) { this.add("PUT", p, h); }
  patch(p: string, h: Handler) { this.add("PATCH", p, h); }
  delete(p: string, h: Handler) { this.add("DELETE", p, h); }
  use(a: string | RouterImpl, b?: RouterImpl) {
    if (typeof a === "string") this.layers.push({ kind: "mount", pattern: a, router: b! });
    else this.layers.push({ kind: "mount", pattern: "/", router: a });
  }

  /** Runs the first route that matches; false when none does. Params merge down (mergeParams). */
  async dispatch(req: Request, res: Response, path = req.path, params: Params = {}): Promise<boolean> {
    for (const layer of this.layers) {
      if (layer.kind === "route") {
        if (layer.method !== req.method) continue;
        const m = match(layer.pattern, path, false);
        if (!m) continue;
        req.params = { ...params, ...m.params };
        await layer.handler(req, res);
        return true;
      }
      const m = match(layer.pattern, path, true);
      if (m && (await layer.router.dispatch(req, res, m.rest, { ...params, ...m.params }))) return true;
    }
    return false;
  }
}

export type IRouter = RouterImpl;
export function Router(opts?: { mergeParams?: boolean }): RouterImpl { return new RouterImpl(opts); }

/** Runs `router` on a fetch Request whose path starts with `base`; null when no route matched. */
export async function handleWith(router: RouterImpl, request: Request_, base: string): Promise<Response_ | null> {
  const url = new URL(request.url);
  const headers: Record<string, string> = {};
  request.headers.forEach((v, k) => { headers[k] = v; });
  let body: unknown = {};
  if (request.method !== "GET" && request.method !== "HEAD") {
    const text = await request.text();
    if (text.length > 256 * 1024) return Response.json({ error: "Request body too large" }, { status: 413 });
    if (text) {
      try { body = JSON.parse(text); } catch { return Response.json({ error: "Invalid JSON body" }, { status: 400 }); }
    }
  }
  const req: Request = {
    method: request.method,
    path: url.pathname.slice(base.length) || "/",
    params: {},
    query: Object.fromEntries(url.searchParams),
    body,
    headers,
    ip: request.headers.get("cf-connecting-ip") ?? undefined,
  };
  let out: Response_ | null = null;
  const extra = new Headers();
  const res: Response = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(b) { out = Response.json(b, { status: this.statusCode, headers: extra }); },
    send(b) { out = new Response(this.statusCode === 204 ? null : (b ?? null), { status: this.statusCode, headers: extra }); },
    setHeader(name, value) { extra.set(name, value); },
  };
  const matched = await router.dispatch(req, res);
  if (!matched) return null;
  return out ?? new Response(null, { status: res.statusCode, headers: extra });
}
type Request_ = globalThis.Request;
type Response_ = globalThis.Response;
