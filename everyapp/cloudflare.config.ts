import { defineConfig } from "cf/config";
import { everyAppWorker } from "@every-app/sdk/cloudflare";
import * as entrypoint from "./src/entry.worker.ts" with { type: "cf-worker" };
import manifest from "./everyapp.config.ts";

export default defineConfig((ctx) => ({
  worker: {
    ...everyAppWorker({ manifest, entrypoint, ctx }),
    // The React app is a single-page app in the asset bundle: any path that isn't a
    // file gets index.html. The API and the public scan page run in the Worker.
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*", "/scan/*"],
    },
  },
}));
