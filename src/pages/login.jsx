import { useLayoutEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { CircleAlert, Eye, EyeOff, KeyRound, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { SHORT_HOST } from "@/lib/api";
import { Private } from "@/components/privacy";
import { gsap, guard, reducedMotion } from "@/lib/motion";

export function LoginPage() {
  const [key, setKey] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { login, apiKey, isValid } = useAuth();
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const formRef = useRef(null);

  useLayoutEffect(() => {
    if (!rootRef.current || reducedMotion()) return;
    const q = gsap.utils.selector(rootRef);
    // clearProps hands every element back to CSS when it lands, so nothing is left
    // with a stale inline opacity (the submit button is dimmed by CSS while disabled).
    const tl = gsap.timeline({ defaults: { ease: "expo.out" } })
      .from(q("[data-logo]"), { scale: 0, rotate: -270, duration: 1.2, ease: "elastic.out(1, 0.5)", clearProps: "transform" })
      .from(q("[data-rise]"), { y: 26, opacity: 0, duration: 0.8, stagger: 0.09, clearProps: "opacity,transform" }, 0.15)
      .from(q("form > *"), { y: 14, opacity: 0, duration: 0.6, stagger: 0.07, clearProps: "opacity,transform" }, 0.45);
    return guard(tl);
  }, []);

  const shake = () => {
    if (!formRef.current || reducedMotion()) return;
    gsap.fromTo(formRef.current, { x: -10 }, { x: 0, duration: 0.6, ease: "elastic.out(1, 0.22)", clearProps: "transform" });
  };

  if (apiKey && isValid) return <Navigate to="/" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!key.trim() || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      if (await login(key)) navigate("/", { replace: true });
      else { setError("That key wasn't accepted. Check it and try again."); shake(); }
    } catch (err) {
      setError(err.message || "Couldn't reach the server. Try again.");
      shake();
    }
    setSubmitting(false);
  };

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div ref={rootRef} className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <img data-logo src="/mattr.svg" alt="" className="mb-5 size-14 rounded-2xl ring-1 ring-border will-change-transform" />
          <Private as="h1" data-rise text="Sign in to Dash" hide={false} scrambleIn className="text-2xl font-semibold tracking-tight" />
          <p data-rise className="mt-1.5 text-sm text-muted-foreground">
            Short links and click analytics for <span className="font-mono">{SHORT_HOST}</span>
          </p>
        </div>

        <form ref={formRef} data-rise onSubmit={handleSubmit} className="rounded-2xl bg-card p-5 ring-1 ring-border">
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
              readOnly={submitting}
              aria-invalid={!!error}
              aria-describedby="api-key-help"
              className="h-full min-w-0 flex-1 bg-transparent font-mono text-base outline-none placeholder:font-sans placeholder:text-muted-foreground md:text-sm"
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
