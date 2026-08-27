import { Router, type Response } from "express";
import { timingSafeEqual } from "crypto";
import { logger } from "../lib/logger";
import {
  hasTrustedMutationOrigin,
  hasValidApiKey,
  rateLimit,
} from "../middleware/security";
import {
  clearSessionCookie,
  hasValidSession,
  isSessionConfigured,
  setSessionCookie,
} from "../lib/session";

export const authRouter = Router();

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function missingConfiguration(res: Response): boolean {
  if (isSessionConfigured()) return false;
  res.status(503).json({
    error: "Server is not configured: APP_PASSWORD and SESSION_SECRET are required.",
  });
  return true;
}

authRouter.post(
  "/login",
  rateLimit({ windowMs: 60_000, max: 10, name: "auth-login" }),
  (req, res) => {
    if (missingConfiguration(res)) return;

    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const configuredPassword = process.env.APP_PASSWORD!;
    if (!password || !safeEqual(password, configuredPassword)) {
      logger.warn({ ip: req.ip }, "Failed app login attempt");
      res.status(401).json({ error: "Invalid password." });
      return;
    }

    setSessionCookie(res);
    res.json({ authenticated: true });
  },
);

authRouter.get("/session", (req, res) => {
  const authenticated = hasValidSession(req) || hasValidApiKey(req);
  if (!isSessionConfigured() && !authenticated) {
    missingConfiguration(res);
    return;
  }
  res.json({ authenticated });
});

authRouter.post("/logout", (req, res) => {
  if (hasValidSession(req) && !hasTrustedMutationOrigin(req)) {
    res.status(403).json({ error: "Forbidden: invalid request origin." });
    return;
  }
  clearSessionCookie(res);
  res.json({ authenticated: false });
});