import { useState, useEffect } from "react";
import {
  useHealthCheck,
  getHealthCheckQueryKey,
  getGetTilesQueryKey,
  getTileVisibility,
  updateTileVisibility,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RefreshCw, Server, AlertCircle, CheckCircle2, Wifi, WifiOff, Eye, EyeOff, KeyRound, Loader2, BookOpen, Bluetooth, QrCode, Radio, Map, Package, ScanLine, ChevronDown, ChevronUp, ShieldAlert, UserRoundX, LogOut } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { getAppKey, setAppKey, authHeaders } from "@/lib/app-key";
import { ShieldCheck } from "lucide-react";
import { Switch } from "@/components/ui/switch";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface CredentialsStatus {
  configured: boolean;
  email: string | null;
  source: "override" | "env" | "none";
  sessionActive: boolean;
  authError: boolean;
  authErrorRetrySec: number | null;
}

export default function Settings() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: health, isError: apiError } = useHealthCheck({
    query: { queryKey: getHealthCheckQueryKey() }
  });

  const [credStatus, setCredStatus] = useState<CredentialsStatus | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [appKeyInput, setAppKeyInput] = useState("");
  const [showAppKey, setShowAppKey] = useState(false);
  const [appKeySet, setAppKeySet] = useState(() => !!getAppKey());
  const [loggingOut, setLoggingOut] = useState(false);
  const [tileVisibility, setTileVisibility] = useState<Awaited<ReturnType<typeof getTileVisibility>> | null>(null);
  const [visibilityLoading, setVisibilityLoading] = useState(true);
  const [visibilityLoadError, setVisibilityLoadError] = useState(false);
  const [visibilitySaving, setVisibilitySaving] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/api/settings/credentials`, { headers: authHeaders(), credentials: "include" })
      .then((r) => r.json())
      .then((d) => setCredStatus(d))
      .catch(() => setCredStatus(null));
  }, []);

  useEffect(() => {
    getTileVisibility({ headers: authHeaders() })
      .then((data) => {
        setTileVisibility(data);
        setVisibilityLoadError(false);
      })
      .catch(() => {
        setTileVisibility(null);
        setVisibilityLoadError(true);
      })
      .finally(() => setVisibilityLoading(false));
  }, []);

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/settings/credentials`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ email: email.trim(), password: password.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Authentication Failed", description: data.error ?? "Invalid credentials.", variant: "destructive" });
      } else {
        setCredStatus({
          configured: true,
          email: data.email,
          source: "override",
          sessionActive: true,
          authError: false,
          authErrorRetrySec: null,
        });
        setPassword("");
        toast({ title: "Connected", description: `Signed in as ${data.email}.` });
        await queryClient.invalidateQueries({ queryKey: getGetTilesQueryKey() });
      }
    } catch {
      toast({ title: "Error", description: "Could not reach the server.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAppKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setAppKey(appKeyInput);
    setAppKeySet(!!appKeyInput.trim());
    setAppKeyInput("");
    toast({
      title: appKeyInput.trim() ? "Access Key Saved" : "Access Key Cleared",
      description: appKeyInput.trim()
        ? "Stored on this device. Reloading data..."
        : "This device will no longer authenticate.",
    });
    await queryClient.invalidateQueries();
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const response = await fetch(`${API_BASE}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) throw new Error("Could not sign out.");
      // End both authentication paths on this browser for a consistent sign out.
      setAppKey(null);
      window.location.reload();
    } catch {
      toast({ title: "Sign Out Failed", description: "Could not reach the server.", variant: "destructive" });
      setLoggingOut(false);
    }
  };

  const handleRefresh = async () => {
    setSyncing(true);
    try {
      await queryClient.invalidateQueries({ queryKey: getGetTilesQueryKey() });
      toast({ title: "Sync Initiated", description: "Re-fetching tile locations." });
    } catch {
      toast({ title: "Sync Failed", description: "Could not contact Tile API.", variant: "destructive" });
    } finally {
      setSyncing(false);
    }
  };

  const handleTileVisibilityChange = async (hideExisting: boolean) => {
    setVisibilitySaving(true);
    try {
      const data = await updateTileVisibility(
        { hideExisting },
        { headers: authHeaders() },
      );
      setTileVisibility(data);
      await queryClient.invalidateQueries({ queryKey: getGetTilesQueryKey() });
      await queryClient.invalidateQueries();
      toast({
        title: hideExisting ? "Personal Tiles Hidden" : "Tile Visibility Restored",
        description: hideExisting
          ? `${data.hiddenTileCount} existing Tile${data.hiddenTileCount === 1 ? "" : "s"} hidden. New Tiles will still appear.`
          : "All Tile devices are visible again.",
      });
    } catch (err) {
      toast({
        title: "Could Not Update Tile Privacy",
        description: err instanceof Error ? err.message : "Could not create the Tile privacy snapshot.",
        variant: "destructive",
      });
    } finally {
      setVisibilitySaving(false);
    }
  };

  const isConnected = credStatus?.configured && credStatus?.sessionActive;

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto w-full space-y-6 md:space-y-8">
      <header className="border-b border-border pb-3 md:pb-4">
        <h1 className="text-xl md:text-2xl font-bold font-mono text-primary uppercase tracking-widest flex items-center gap-2">
          <Server className="h-5 w-5 md:h-6 md:w-6" /> System Configuration
        </h1>
        <p className="text-xs md:text-sm font-mono text-muted-foreground mt-1">
          Manage Tile account credentials and system diagnostics.
        </p>
      </header>

      <div className="grid gap-4 md:gap-6">

        {/* Legacy App Access Key */}
        <Card className="border-primary/20 bg-card rounded-none">
          <CardHeader className="border-b border-border bg-muted/30 py-3 px-4">
            <div className="flex items-center justify-between">
              <div>
                  <CardTitle className="font-mono uppercase tracking-wider text-xs md:text-sm flex items-center gap-2">
                   <ShieldCheck className="h-4 w-4" /> Legacy App Access Key
                </CardTitle>
                <CardDescription className="font-mono text-xs mt-0.5">
                   Optional compatibility key for existing devices and scripts. New browsers use the shared-password sign-in.
                </CardDescription>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-xs">
                {appKeySet ? (
                  <span className="text-green-500 uppercase tracking-wider">Set</span>
                ) : (
                  <span className="text-yellow-500 uppercase tracking-wider">Not set</span>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 md:p-6">
            <form onSubmit={handleSaveAppKey} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Input
                  type={showAppKey ? "text" : "password"}
                  autoComplete="off"
                  placeholder={appKeySet ? "•••••••• (saved on this device)" : "Paste access key"}
                  value={appKeyInput}
                  onChange={(e) => setAppKeyInput(e.target.value)}
                  className="font-mono rounded-none bg-background border-border focus-visible:ring-primary text-sm pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowAppKey((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  tabIndex={-1}
                >
                  {showAppKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <Button
                type="submit"
                className="font-mono uppercase tracking-wider rounded-none gap-2 w-full sm:w-auto flex-shrink-0"
              >
                <KeyRound className="h-4 w-4" /> Save Key
              </Button>
            </form>
            <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-mono text-xs text-muted-foreground">
                Browser sessions use a secure HTTP-only cookie and do not store your password.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={handleLogout}
                disabled={loggingOut}
                className="w-full flex-shrink-0 rounded-none font-mono uppercase tracking-wider sm:w-auto"
              >
                {loggingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                {loggingOut ? "Signing out..." : "Sign out"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Tile Account Credentials */}
        <Card className="border-primary/20 bg-card rounded-none">
          <CardHeader className="border-b border-border bg-muted/30 py-3 px-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="font-mono uppercase tracking-wider text-xs md:text-sm flex items-center gap-2">
                  <KeyRound className="h-4 w-4" /> Tile Account
                </CardTitle>
                <CardDescription className="font-mono text-xs mt-0.5">
                  Sign in with your Tile account to sync tracker locations.
                </CardDescription>
              </div>
              {credStatus && (
                <div className="flex items-center gap-1.5 font-mono text-xs">
                  {isConnected ? (
                    <>
                      <Wifi className="h-3.5 w-3.5 text-green-500" />
                      <span className="text-green-500 uppercase tracking-wider">Connected</span>
                    </>
                  ) : credStatus.configured ? (
                    <>
                      <WifiOff className="h-3.5 w-3.5 text-yellow-500" />
                      <span className="text-yellow-500 uppercase tracking-wider">Idle</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-muted-foreground uppercase tracking-wider">Not set</span>
                    </>
                  )}
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-4 md:p-6 space-y-5">
            {/* Auth error banner — shown prominently when credentials are wrong */}
            {credStatus?.authError && (
              <div className="flex items-start gap-3 p-3 border border-destructive/50 bg-destructive/10 text-destructive font-mono text-xs">
                <ShieldAlert className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-bold uppercase tracking-wider">Invalid Tile password</span>
                  <p className="opacity-90">
                    Login for <span className="font-semibold">{credStatus.email}</span> is being rejected by Tile.
                    Re-enter your correct password below to reconnect.
                  </p>
                  {credStatus.authErrorRetrySec != null && (
                    <p className="opacity-70 text-[10px] uppercase tracking-wider">
                      Next retry attempt in {credStatus.authErrorRetrySec}s — the app has paused requests to protect your account from lockout.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Current status banner (only shown when no auth error) */}
            {credStatus?.configured && !credStatus.authError && (
              <div className={`flex items-center gap-3 p-3 border font-mono text-xs ${isConnected ? "border-green-500/30 bg-green-500/5 text-green-400" : "border-yellow-500/30 bg-yellow-500/5 text-yellow-400"}`}>
                {isConnected
                  ? <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
                  : <AlertCircle className="h-4 w-4 flex-shrink-0" />}
                <div>
                  <span className="font-semibold">
                    {isConnected ? "Active session" : "Credentials stored"}
                  </span>
                  {" — "}
                  <span className="opacity-80">{credStatus.email}</span>
                  {credStatus.source === "env" && (
                    <span className="ml-2 opacity-60">(from environment)</span>
                  )}
                </div>
              </div>
            )}

            {/* Login form */}
            <form onSubmit={handleSaveCredentials} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    Email
                  </Label>
                  <Input
                    type="email"
                    autoComplete="username"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="font-mono rounded-none bg-background border-border focus-visible:ring-primary text-sm"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    Password
                  </Label>
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="font-mono rounded-none bg-background border-border focus-visible:ring-primary text-sm pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <p className="font-mono text-xs text-muted-foreground">
                  Credentials are kept in server memory and not written to disk.
                  They reset on server restart.
                </p>
                <Button
                  type="submit"
                  disabled={saving || !email.trim() || !password.trim()}
                  className="font-mono uppercase tracking-wider rounded-none gap-2 w-full sm:w-auto flex-shrink-0"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                  {saving ? "Connecting..." : credStatus?.configured ? "Update Credentials" : "Connect Account"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Tile Privacy */}
        <Card className="border-primary/20 bg-card rounded-none">
          <CardHeader className="border-b border-border bg-muted/30 py-3 px-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle className="font-mono uppercase tracking-wider text-xs md:text-sm flex items-center gap-2">
                  <UserRoundX className="h-4 w-4" /> Tile Privacy
                </CardTitle>
                <CardDescription className="font-mono text-xs mt-0.5">
                  Hide your current personal Tiles while allowing new trackers to appear.
                </CardDescription>
              </div>
              {tileVisibility && (
                <span className={`font-mono text-xs uppercase tracking-wider ${tileVisibility.hideExisting ? "text-green-500" : "text-muted-foreground"}`}>
                  {tileVisibility.hideExisting ? "Protected" : "Showing All"}
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-4 md:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="hide-existing-tiles" className="font-mono text-sm uppercase tracking-wider cursor-pointer">
                  Hide existing/personal Tiles
                </Label>
                <p className="font-mono text-xs text-muted-foreground leading-relaxed max-w-2xl">
                  {tileVisibility?.hideExisting
                    ? `The app is hiding ${tileVisibility.hiddenTileCount} Tile${tileVisibility.hiddenTileCount === 1 ? "" : "s"} captured when privacy mode was enabled. Any Tile added afterward remains visible.`
                    : "When enabled, FieldTrack captures your current Tile list and hides those personal trackers. Any Tile added afterward remains visible."}
                </p>
                {tileVisibility?.snapshotAt && (
                  <p className="font-mono text-[10px] text-muted-foreground/70 uppercase tracking-wider">
                    Snapshot saved {new Date(tileVisibility.snapshotAt).toLocaleString()}
                  </p>
                )}
              </div>
              <Switch
                id="hide-existing-tiles"
                checked={tileVisibility?.hideExisting ?? false}
                onCheckedChange={handleTileVisibilityChange}
                disabled={!tileVisibility || visibilityLoading || visibilitySaving}
                aria-label="Hide existing personal Tiles"
                data-testid="switch-hide-existing-tiles"
              />
            </div>
            {visibilitySaving && (
              <div className="mt-4 flex items-center gap-2 font-mono text-xs text-primary">
                <Loader2 className="h-4 w-4 animate-spin" />
                {tileVisibility?.hideExisting ? "Restoring all Tiles..." : "Capturing current Tile list..."}
              </div>
            )}
            {visibilityLoadError && (
              <div className="mt-4 flex items-start gap-2 border border-yellow-500/30 bg-yellow-500/5 p-3 font-mono text-xs text-yellow-400">
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <span>Tile privacy settings could not be loaded. Save the App Access Key above, then reload this page.</span>
              </div>
            )}
            {tileVisibility?.hideExisting && (
              <div className="mt-4 flex items-start gap-2 border border-green-500/30 bg-green-500/5 p-3 font-mono text-xs text-green-400">
                <ShieldCheck className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <span>Privacy filter is active. Existing personal Tile locations and statuses are excluded from Tile-powered views.</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* System Health */}
        <Card className="border-border bg-card rounded-none">
          <CardHeader className="border-b border-border bg-muted/30 py-3 px-4">
            <CardTitle className="font-mono uppercase tracking-wider text-xs md:text-sm">System Health</CardTitle>
          </CardHeader>
          <CardContent className="p-4 md:p-6">
            <div className="flex items-center gap-3 md:gap-4 p-3 md:p-4 border border-border bg-background">
              {apiError ? (
                <AlertCircle className="h-7 w-7 md:h-8 md:w-8 text-destructive flex-shrink-0" />
              ) : (
                <CheckCircle2 className="h-7 w-7 md:h-8 md:w-8 text-green-500 flex-shrink-0" />
              )}
              <div className="flex flex-col">
                <span className="font-mono font-bold text-foreground text-sm">API SERVER</span>
                <span className="font-mono text-xs md:text-sm text-muted-foreground">
                  {apiError ? "OFFLINE or UNREACHABLE" : "ONLINE — Nominal"}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Manual Sync */}
        <Card className="border-border bg-card rounded-none">
          <CardHeader className="border-b border-border bg-muted/30 py-3 px-4">
            <CardTitle className="font-mono uppercase tracking-wider text-xs md:text-sm">Synchronisation</CardTitle>
            <CardDescription className="font-mono text-xs">Force a refresh of all tile locations and statuses.</CardDescription>
          </CardHeader>
          <CardContent className="p-4 md:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="font-mono text-xs text-muted-foreground">
                Tile locations update automatically. Use this to force an immediate refresh.
              </p>
              <Button
                onClick={handleRefresh}
                disabled={syncing}
                variant="outline"
                data-testid="button-force-sync"
                className="font-mono uppercase tracking-wider rounded-none gap-2 w-full sm:w-auto flex-shrink-0"
              >
                {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                Force Sync
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* How to Use This App */}
        <HowToUse />

      </div>
    </div>
  );
}

function HowToUse() {
  const [open, setOpen] = useState(true);

  return (
    <Card className="border-border bg-card rounded-none">
      <CardHeader
        className="border-b border-border bg-muted/30 py-3 px-4 cursor-pointer select-none"
        onClick={() => setOpen(v => !v)}
      >
        <div className="flex items-center justify-between">
          <CardTitle className="font-mono uppercase tracking-wider text-xs md:text-sm flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-primary" /> How to Use FieldTrack
          </CardTitle>
          {open ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
        </div>
      </CardHeader>

      {open && (
        <CardContent className="p-0 divide-y divide-border">

          {/* Tracking tag comparison */}
          <div className="p-4 md:p-6 space-y-4">
            <h3 className="font-mono text-xs uppercase tracking-widest text-primary font-bold">Tracking Tag Types</h3>
            <p className="font-mono text-xs text-muted-foreground leading-relaxed">
              Each piece of equipment can carry one or more tag types simultaneously — they complement each other. Mix and match based on how the equipment is used in the field.
            </p>

            <div className="grid gap-3 md:grid-cols-3">
              {/* Tile Bluetooth */}
              <div className="border border-primary/30 bg-primary/5 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Bluetooth className="h-5 w-5 text-primary flex-shrink-0" />
                  <span className="font-mono text-sm font-bold text-foreground uppercase tracking-wider">Tile Bluetooth</span>
                </div>
                <div className="space-y-1.5">
                  <p className="font-mono text-xs text-muted-foreground leading-relaxed">
                    A small hardware tracker attached to the equipment. Communicates its GPS position via the Tile network and your phone's Bluetooth.
                  </p>
                  <ul className="font-mono text-xs space-y-1 mt-2">
                    <li className="flex items-start gap-1.5 text-green-400"><span className="mt-0.5 flex-shrink-0">✓</span><span>Passive, automatic location updates — no one needs to scan anything</span></li>
                    <li className="flex items-start gap-1.5 text-green-400"><span className="mt-0.5 flex-shrink-0">✓</span><span>Live map view shows exact GPS position</span></li>
                    <li className="flex items-start gap-1.5 text-green-400"><span className="mt-0.5 flex-shrink-0">✓</span><span>7-day location history per tracker</span></li>
                    <li className="flex items-start gap-1.5 text-green-400"><span className="mt-0.5 flex-shrink-0">✓</span><span>Lost / Active / Dead status alerts</span></li>
                    <li className="flex items-start gap-1.5 text-yellow-500"><span className="mt-0.5 flex-shrink-0">△</span><span>Requires Tile hardware + account subscription</span></li>
                    <li className="flex items-start gap-1.5 text-yellow-500"><span className="mt-0.5 flex-shrink-0">△</span><span>Battery life ~1 year; needs periodic replacement</span></li>
                  </ul>
                  <p className="font-mono text-[10px] text-muted-foreground/60 pt-1 uppercase tracking-wider">Best for: drones, boats, high-value mobile gear</p>
                </div>
              </div>

              {/* QR Code */}
              <div className="border border-border bg-muted/10 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <QrCode className="h-5 w-5 text-primary flex-shrink-0" />
                  <span className="font-mono text-sm font-bold text-foreground uppercase tracking-wider">QR Code Label</span>
                </div>
                <div className="space-y-1.5">
                  <p className="font-mono text-xs text-muted-foreground leading-relaxed">
                    A printable label generated automatically for every equipment record. Any phone camera can scan it — no app required.
                  </p>
                  <ul className="font-mono text-xs space-y-1 mt-2">
                    <li className="flex items-start gap-1.5 text-green-400"><span className="mt-0.5 flex-shrink-0">✓</span><span>Zero hardware cost — print and laminate</span></li>
                    <li className="flex items-start gap-1.5 text-green-400"><span className="mt-0.5 flex-shrink-0">✓</span><span>Records GPS location + timestamp on each scan</span></li>
                    <li className="flex items-start gap-1.5 text-green-400"><span className="mt-0.5 flex-shrink-0">✓</span><span>Works with any smartphone camera</span></li>
                    <li className="flex items-start gap-1.5 text-green-400"><span className="mt-0.5 flex-shrink-0">✓</span><span>Creates an audit trail of who checked the gear</span></li>
                    <li className="flex items-start gap-1.5 text-yellow-500"><span className="mt-0.5 flex-shrink-0">△</span><span>Location only updates when someone actively scans it</span></li>
                    <li className="flex items-start gap-1.5 text-yellow-500"><span className="mt-0.5 flex-shrink-0">△</span><span>Labels can wear; use laminated or metal-backed versions outdoors</span></li>
                  </ul>
                  <p className="font-mono text-[10px] text-muted-foreground/60 pt-1 uppercase tracking-wider">Best for: rope access gear, NDT probes, cases &amp; bags</p>
                </div>
              </div>

              {/* RFID */}
              <div className="border border-border bg-muted/10 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Radio className="h-5 w-5 text-primary flex-shrink-0" />
                  <span className="font-mono text-sm font-bold text-foreground uppercase tracking-wider">RFID Tag</span>
                </div>
                <div className="space-y-1.5">
                  <p className="font-mono text-xs text-muted-foreground leading-relaxed">
                    A passive radio-frequency tag embedded in or affixed to equipment. Read by a handheld or fixed RFID reader at close range.
                  </p>
                  <ul className="font-mono text-xs space-y-1 mt-2">
                    <li className="flex items-start gap-1.5 text-green-400"><span className="mt-0.5 flex-shrink-0">✓</span><span>Scan dozens of items simultaneously in seconds</span></li>
                    <li className="flex items-start gap-1.5 text-green-400"><span className="mt-0.5 flex-shrink-0">✓</span><span>No line-of-sight required — reads through cases and bags</span></li>
                    <li className="flex items-start gap-1.5 text-green-400"><span className="mt-0.5 flex-shrink-0">✓</span><span>No battery — passive tags last indefinitely</span></li>
                    <li className="flex items-start gap-1.5 text-green-400"><span className="mt-0.5 flex-shrink-0">✓</span><span>Rugged variants survive harsh environments</span></li>
                    <li className="flex items-start gap-1.5 text-yellow-500"><span className="mt-0.5 flex-shrink-0">△</span><span>Requires a dedicated RFID reader device</span></li>
                    <li className="flex items-start gap-1.5 text-yellow-500"><span className="mt-0.5 flex-shrink-0">△</span><span>Read range typically 1–5 m; no GPS position recorded</span></li>
                  </ul>
                  <p className="font-mono text-[10px] text-muted-foreground/60 pt-1 uppercase tracking-wider">Best for: bulk inventory checks, storage cages, workshops</p>
                </div>
              </div>
            </div>
          </div>

          {/* Module guide */}
          <div className="p-4 md:p-6 space-y-4">
            <h3 className="font-mono text-xs uppercase tracking-widest text-primary font-bold">Module Guide</h3>
            <div className="grid gap-3 md:grid-cols-2">
              {[
                {
                  icon: <Map className="h-4 w-4 text-primary" />,
                  title: "Map View",
                  desc: 'See all Tile-linked equipment on a live map. Click any marker to open the tracker panel. Unlinked trackers show a "Link Equipment" button — click it to register a new equipment record and bind it to that tracker.',
                },
                {
                  icon: <Package className="h-4 w-4 text-primary" />,
                  title: "Equipment",
                  desc: "Full registry of every tracked item. Each row shows the Tile status, last-known city, and category. Click Add to link a new record to a tracker. Click Details to view use logs, component history, QR label, and location history.",
                },
                {
                  icon: <ScanLine className="h-4 w-4 text-primary" />,
                  title: "Scanner",
                  desc: "Point your camera at any FieldTrack QR code to log a check-in. The app records the GPS coordinates and timestamp automatically. Use this at the start and end of every job to build a location audit trail.",
                },
                {
                  icon: <BookOpen className="h-4 w-4 text-primary" />,
                  title: "Equipment Detail",
                  desc: "Each equipment record has a Use Log (flight hours, maintenance, inspections), a Components section (batteries, rotors, ropes, probes), QR scan history, and Tile location history — all printable as a single service record.",
                },
              ].map(item => (
                <div key={item.title} className="flex gap-3 p-3 border border-border bg-background">
                  <div className="flex-shrink-0 mt-0.5">{item.icon}</div>
                  <div>
                    <p className="font-mono text-xs font-bold uppercase tracking-wider text-foreground mb-1">{item.title}</p>
                    <p className="font-mono text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick tips */}
          <div className="p-4 md:p-6 space-y-3">
            <h3 className="font-mono text-xs uppercase tracking-widest text-primary font-bold">Quick Tips</h3>
            <ul className="grid gap-2 md:grid-cols-2 font-mono text-xs text-muted-foreground">
              {[
                "Combine a Tile tracker + QR label on the same item for both passive and active tracking.",
                "Use the Print button on any equipment detail page to generate a PDF service record.",
                "Components (batteries, rotors, probes) have their own service logs — track replacement cycles independently.",
                "The Map link button on any equipment detail page flies you straight to that tracker on the map.",
                "QR codes work offline — the scan page only needs a network connection to submit the location.",
                "Equipment categories (Drone, NDT, Laser, Boat, Rope Access) filter the Equipment list for quick lookup.",
              ].map((tip, i) => (
                <li key={i} className="flex items-start gap-2 p-2 border border-border/50">
                  <span className="text-primary font-bold flex-shrink-0">{String(i + 1).padStart(2, "0")}.</span>
                  <span className="leading-relaxed">{tip}</span>
                </li>
              ))}
            </ul>
          </div>

        </CardContent>
      )}
    </Card>
  );
}
