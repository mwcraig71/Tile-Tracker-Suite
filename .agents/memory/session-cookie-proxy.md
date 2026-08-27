---
name: Session cookie proxy behavior
description: Security constraint for browser sessions behind Replit artifact routing.
---

Treat browser session cookies as cross-site-capable even when the application sets `SameSite=Lax`; protect every cookie-authenticated state-changing request with a server-side origin check.

**Why:** Replit artifact routing was observed rewriting the session cookie to `SameSite=None; Secure`. CORS does not prevent cross-site form submissions or other CSRF side effects.

**How to apply:** Keep public scan routes deliberately exempt, keep explicit bearer-token clients independent of cookie CSRF checks, and reject untrusted origins before protected mutation handlers run.