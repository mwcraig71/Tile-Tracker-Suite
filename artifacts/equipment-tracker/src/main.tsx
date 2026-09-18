import { createRoot } from "react-dom/client";
import { setAuthTokenGetter } from "@workspace/api-client-react";
import App from "./App";
import { getAppKey } from "./lib/app-key";
import "./index.css";

// Keep optional API-key support for trusted devices and scripts.
setAuthTokenGetter(() => getAppKey());

createRoot(document.getElementById("root")!).render(<App />);
