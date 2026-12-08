// The Replit app's entry (../artifacts/equipment-tracker/src/main.tsx) without the
// shared API key: the Gateway's sign-in cookie goes with every same-origin call.
import { createRoot } from "react-dom/client";
import App from "@/App";
import "./app.css";

createRoot(document.getElementById("root")!).render(<App />);
