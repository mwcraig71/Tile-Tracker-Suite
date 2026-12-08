import { defineEveryApp } from "@every-app/sdk";

// Tile Tracker (FieldTrack) behind the EveryApp Gateway. The Gateway signs
// people in (the shared APP_API_KEY / APP_PASSWORD are gone); equipment,
// logs, components, maintenance and QR scans live in D1 instead of Postgres.
export default defineEveryApp({
  id: "tile-tracker",
  name: "Tile Tracker",
  description: "Equipment tracker: Tile Bluetooth locations, printable QR labels, RFID/NFC tags, use logs and maintenance.",
  icon: "/everyapp-icon.svg",
  access: "everyone",
  publicAssets: ["/everyapp-icon.svg", "/favicon.svg"],
  // A printed QR label opens /scan/<token> on whoever's phone scans it: that page
  // and its two calls (read the item, report the GPS fix) need no sign-in.
  public: [
    { path: "/scan/*", methods: ["GET"] },
    { path: "/api/scan/*", methods: ["GET", "POST"] },
  ],
  resources: {
    d1: ["DB"],
  },
  migrations: { engine: "d1-sql", dir: "migrations" },
  features: {
    tile: {
      name: "Tile sign-in kept",
      why: "Lets the app sign in to Tile again by itself when a session ends. Without it, sign in from Settings → Tile Account when asked.",
      steps: [
        "In this folder: node ~/Projects/everyapp-gateway/packages/cli/bin/everyapp.js secret set TILE_EMAIL",
        "Then the same for TILE_PASSWORD",
      ],
      secrets: [
        { name: "TILE_EMAIL", how: "The Tile account's email" },
        { name: "TILE_PASSWORD", how: "The Tile account's password" },
      ],
    },
  },
});
