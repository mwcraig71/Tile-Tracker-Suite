// The Replit app's entry (../artifacts/equipment-tracker/src/main.tsx) without the
// shared API key: the Gateway's sign-in cookie goes with every same-origin call.
// The "All apps" bar back to the Gateway sits above it.
import { createRoot } from "react-dom/client";
import App from "@/App";
import { GatewayBar } from "./GatewayBar";
import "./app.css";

createRoot(document.getElementById("root")!).render(
  <div className="flex h-dvh flex-col">
    <GatewayBar />
    <div className="ea-fit min-h-0 flex-1 overflow-y-auto">
      <App />
    </div>
  </div>,
);
