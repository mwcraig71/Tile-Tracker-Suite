import { useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface LoginPageProps {
  onAuthenticated: () => void;
}

export default function LoginPage({ onAuthenticated }: LoginPageProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password.trim() || submitting) return;

    setSubmitting(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Unable to sign in.");
        return;
      }
      setPassword("");
      onAuthenticated();
    } catch {
      setError("Could not reach the FieldTrack server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md border border-primary/20 bg-card">
        <div className="border-b border-border bg-muted/30 p-5 md:p-6">
          <div className="flex items-center gap-2 text-primary font-bold text-xl uppercase tracking-wider font-mono">
            <div className="w-4 h-4 bg-primary" />
            FieldTrack
          </div>
          <p className="mt-4 flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">
            <LockKeyhole className="h-4 w-4 text-primary" />
            Shared access
          </p>
        </div>

        <div className="p-5 md:p-6 space-y-5">
          <div className="space-y-1.5">
            <h1 className="font-mono text-lg uppercase tracking-wider text-foreground">Sign in to FieldTrack</h1>
            <p className="font-mono text-xs leading-relaxed text-muted-foreground">
              Enter the shared app password to access equipment, Tile locations, and maintenance records.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="text"
              name="username"
              value="fieldtrack"
              autoComplete="username"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              readOnly
            />
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                autoFocus
                autoComplete="current-password"
                placeholder="Shared app password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-11 rounded-none border-border bg-background pr-10 font-mono text-sm"
                aria-label="Shared app password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {error && (
              <p role="alert" className="border border-destructive/40 bg-destructive/10 p-3 font-mono text-xs text-destructive">
                {error}
              </p>
            )}

            <Button
              type="submit"
              disabled={!password.trim() || submitting}
              className="h-11 w-full rounded-none font-mono uppercase tracking-wider"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              {submitting ? "Signing in..." : "Sign in"}
            </Button>
          </form>

          <p className="border-l-2 border-primary/40 pl-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
            You will stay signed in on this browser. The password is not stored here.
          </p>
        </div>
      </div>
    </main>
  );
}