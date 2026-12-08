# Tile Tracker on EveryApp

Tile Tracker (FieldTrack) as an app behind the EveryApp Gateway at
`https://tile-tracker.apps.strinteg.dev`. The Replit version in `../artifacts`
and `../lib` is left as it is.

- **Sign-in** is the Gateway's. The shared `APP_API_KEY` / `APP_PASSWORD` login
  is gone; anyone in the organization can open it (`access: "everyone"`).
- **The React app is the Replit one, unchanged.** `vite.config.ts` builds it
  straight from `../artifacts/equipment-tracker/src` and
  `../lib/api-client-react/src`, so a fix there shows up in both versions. Only
  the entry (`web/main.tsx`, no API key) and the stylesheet wrapper
  (`web/app.css`, tells Tailwind where the source is) are this version's.
- **API**: the Express routes run in the Worker almost line for line (`src/routes`
  are copies with the imports changed; `src/lib/router.ts` is a small
  Express-style router). Postgres is replaced by D1 (`migrations/0001_init.sql`,
  `src/db/schema.ts`).
- **Public QR scan**: a printed label opens `/scan/<token>`. That page and
  `/api/scan/<token>` (read the item, report the GPS fix) are the only routes
  open without sign-in. The page is a small standalone one (`src/scan-page.ts`),
  since the React app needs a signed-in member. It no longer shows the previous
  scanner's exact GPS position or browser, only the city and time.
- **Tile account**: Settings → Tile Account signs in to Tile and keeps only the
  session in D1 (the password is never stored), shared by every Worker instance.
  If you also set the app secrets `TILE_EMAIL` and `TILE_PASSWORD`, the app signs
  in again by itself when a session ends; without them, sign in from Settings
  when it asks.

## Deploy (Mac mini)

```sh
cd <this folder>
pnpm install
node ~/Projects/everyapp-gateway/packages/cli/bin/everyapp.js deploy
```

Optional, so Tile sign-in survives session expiry (in this folder):

```sh
node ~/Projects/everyapp-gateway/packages/cli/bin/everyapp.js secret set TILE_EMAIL
node ~/Projects/everyapp-gateway/packages/cli/bin/everyapp.js secret set TILE_PASSWORD
```

QR labels printed from the Replit version point at the Replit address. Labels
printed from this version point at `tile-tracker.apps.strinteg.dev`. Data in
the Replit Postgres database is not copied over.

## Develop

`pnpm dev` runs a local Gateway at `http://tile-tracker.localhost:8787` with a
local D1 (migrations applied). `pnpm types:check` type-checks the Worker.
`EVERYAPP_BUILD=1 pnpm exec cf build` reproduces the deploy's build.

`cf` is pinned to `1.0.0-beta.14` (as in the Gateway's starter): `cf`
`1.0.0-beta.30` refuses the pinned `@cloudflare/vite-plugin`
(`2.0.0-beta.sha-91c870c02`), so `cf build`, and with it the deploy, fails.
`everyapp dev` warns that it's tested with beta.30; that warning is harmless.
