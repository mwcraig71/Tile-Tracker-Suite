import { createRoot } from "react-dom/client";
import { setAuthTokenGetter } from "@workspace/api-client-react";
import App from "./App";
import { getAppKey } from "./lib/app-key";
import "./index.css";

// Keep legacy API-key support while browser sessions authenticate via cookie.
setAuthTokenGetter(() => getAppKey());

createRoot(document.getElementById("root")!).render(<App />);
