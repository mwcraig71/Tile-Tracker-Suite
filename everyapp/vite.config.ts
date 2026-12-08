import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

// The React app is the Replit version's, unchanged: its source stays in
// ../artifacts/equipment-tracker and ../lib/api-client-react. Those folders have
// no node_modules of their own on a deploy, so their package imports resolve
// from this folder's.
const here = import.meta.dirname;
const web = path.resolve(here, "../artifacts/equipment-tracker");

function packagesFromHere(): Plugin {
  const anchor = path.join(here, "index.html");
  return {
    name: "tile-tracker:packages-from-here",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (!importer || importer.startsWith(here + path.sep) || importer === anchor) return null;
      if (source.startsWith(".") || source.startsWith("/") || source.startsWith("\0") || source.startsWith("@/") || source.startsWith("@workspace/")) return null;
      if (source.includes(":")) return null;
      return this.resolve(source, anchor, { ...options, skipSelf: true });
    },
  };
}

export default defineConfig({
  server: {
    // `everyapp dev` passes the port in PORT.
    host: "127.0.0.1",
    port: Number(process.env.PORT ?? 3001),
    strictPort: true,
    fs: { allow: [".."] },
  },
  resolve: {
    alias: {
      "@workspace/api-client-react": path.resolve(here, "../lib/api-client-react/src/index.ts"),
      "@assets": path.resolve(here, "../attached_assets"),
      "@": path.join(web, "src"),
      // The app's index.css imports these; resolve them from here too.
      "leaflet/dist/leaflet.css": path.resolve(here, "node_modules/leaflet/dist/leaflet.css"),
      "tw-animate-css": path.resolve(here, "node_modules/tw-animate-css/dist/tw-animate.css"),
    },
    dedupe: ["react", "react-dom"],
  },
  plugins: [
    packagesFromHere(),
    // Reads cloudflare.config.ts. Local dev never touches remote resources.
    cloudflare({ remoteBindings: false }),
    react(),
    tailwindcss(),
  ],
});
