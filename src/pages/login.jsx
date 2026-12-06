import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { CircleAlert, Eye, EyeOff, KeyRound, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { SHORT_HOST } from "@/lib/api";

export function LoginPage() {
  const [key, setKey] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { login, apiKey, isValid } = useAuth();
  const navigate = useNavigate();

  if (apiKey && isValid) return <Navigate to="/" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!key.trim() || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      if (await login(key)) navigate("/", { replace: true });
      else setError("That key wasn't accepted. Check it and try again.");
    } catch (err) {
      setError(err.message || "Couldn't reach the server. Try again.");
    }
    setSubmitting(false);
  };

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm animate-in fade-in slide-in-from-bottom-2 duration-300">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src="/mattr.svg" alt="" className="mb-5 size-14 rounded-2xl ring-1 ring-foreground/10" />
          <h1 className="text-2xl font-semibold tracking-tight">Sign in to Dash</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Short links and click analytics for <span className="font-mono">{SHORT_HOST}</span>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
          <label htmlFor="api-key" className="mb-2 block text-sm font-medium">API key</label>
          <div className="flex h-11 items-center gap-2.5 rounded-4xl border border-input bg-input/30 pr-1.5 pl-4 transition-colors focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 has-[input[aria-invalid=true]]:border-destructive">
            <KeyRound className="size-4 shrink-0 text-muted-foreground" />
            <input
              id="api-key"
              name="api-key"
              autoFocus
              type={show ? "text" : "password"}
              autoComplete="current-password"
              spellCheck={false}
              placeholder="Paste your key"
              value={key}
              onChange={(e) => { setKey(e.target.value); setError(""); }}
              disabled={submitting}
              aria-invalid={!!error}
              aria-describedby="api-key-help"
              className="h-full min-w-0 flex-1 bg-transparent font-mono text-base outline-none placeholder:font-sans placeholder:text-muted-foreground/70 md:text-sm"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={show ? "Hide key" : "Show key"}
              aria-pressed={show}
              onClick={() => setShow((s) => !s)}
            >
              {show ? <EyeOff /> : <Eye />}
            </Button>
          </div>

          {error ? (
            <p id="api-key-help" role="alert" className="mt-2.5 flex items-start gap-1.5 text-sm text-destructive">
              <CircleAlert className="mt-0.5 size-4 shrink-0" />{error}
            </p>
          ) : (
            <p id="api-key-help" className="mt-2.5 text-xs text-muted-foreground">
              Your key is stored only in this browser.
            </p>
          )}

          <Button type="submit" className="mt-5 h-11 w-full" disabled={submitting || !key.trim()}>
            {submitting && <RotateCw className="animate-spin" />}
            {submitting ? "Checking key" : "Continue"}
          </Button>
        </form>
      </div>
    </main>
  );
}
