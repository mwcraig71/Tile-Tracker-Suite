import { Switch, Route, Router as WouterRouter } from "wouter";
import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/ThemeProvider";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import NotFound from "@/pages/not-found";

import Dashboard from "./pages/Dashboard";
import MapPage from "./pages/MapPage";
import EquipmentList from "./pages/EquipmentList";
import EquipmentDetail from "./pages/EquipmentDetail";
import EquipmentPrintPage from "./pages/EquipmentPrintPage";
import Settings from "./pages/Settings";
import ScanPage from "./pages/ScanPage";
import ScannerPage from "./pages/ScannerPage";
import MaintenancePage from "./pages/MaintenancePage";
import EquipmentSpreadsheet from "./pages/EquipmentSpreadsheet";
import LoginPage from "./pages/LoginPage";
import { authHeaders, getAppKey } from "./lib/app-key";

const queryClient = new QueryClient();
const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function AuthGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<"checking" | "authenticated" | "unauthenticated">("checking");

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE}/api/auth/session`, {
      credentials: "include",
      headers: authHeaders(),
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;
        setStatus(data.authenticated ? "authenticated" : "unauthenticated");
      })
      .catch(() => {
        if (!cancelled) setStatus("unauthenticated");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (status === "checking") {
    return (
      <main className="min-h-screen bg-background flex items-center justify-center">
        <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Checking access…</div>
      </main>
    );
  }

  if (status === "unauthenticated") {
    return <LoginPage onAuthenticated={() => setStatus("authenticated")} />;
  }

  return <>{children}</>;
}

function ProtectedPrintPage() {
  return (
    <AuthGate>
      <EquipmentPrintPage />
    </AuthGate>
  );
}

function Router() {
  return (
    <Switch>
      {/* Standalone pages — no sidebar */}
      <Route path="/scan/:token" component={ScanPage} />
      <Route path="/equipment/:id/print" component={ProtectedPrintPage} />

      {/* App pages with sidebar */}
      <Route>
        <AuthGate>
          <SidebarLayout>
            <Switch>
              <Route path="/" component={Dashboard} />
              <Route path="/map" component={MapPage} />
              <Route path="/equipment/spreadsheet" component={EquipmentSpreadsheet} />
              <Route path="/equipment" component={EquipmentList} />
              <Route path="/equipment/:id" component={EquipmentDetail} />
              <Route path="/maintenance" component={MaintenancePage} />
              <Route path="/scanner" component={ScannerPage} />
              <Route path="/settings" component={Settings} />
              <Route component={NotFound} />
            </Switch>
          </SidebarLayout>
        </AuthGate>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="dark">
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
