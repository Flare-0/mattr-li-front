import { useState } from "react";
import { ArrowRight, Link2, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createUrl, getShortUrl, SHORT_HOST } from "@/lib/api";
import { normalizeUrl } from "@/lib/format";
import { cn } from "@/lib/utils";

const field =
  "flex h-11 items-center rounded-4xl border border-input bg-input/30 px-4 transition-colors focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20";
const bareInput =
  "h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground/70 disabled:opacity-50 md:text-sm";

// Form for a new short link. Calls onCreated({ id, url }, copiedToClipboard).
export function CreateLink({ onCreated }) {
  const [url, setUrl] = useState("");
  const [customId, setCustomId] = useState("");
  const [creating, setCreating] = useState(false);
  const [errors, setErrors] = useState({});

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (creating) return;
    const target = normalizeUrl(url);
    const id = customId.trim();
    const next = {};
    if (!target) next.url = "Enter a valid web address, like example.com/page";
    if (id && !/^[\w-]+$/.test(id)) next.id = "Use only letters, numbers, - and _";
    else if (id.toLowerCase() === "api") next.id = "That name is reserved";
    setErrors(next);
    if (next.url || next.id) {
      document.getElementById(next.url ? "new-url" : "new-id")?.focus();
      return;
    }

    setCreating(true);
    try {
      const result = await createUrl(target, id || null);
      if (!result?.id) throw new Error(result?.error || "Couldn't create the link");
      let copied = false;
      try {
        await navigator.clipboard.writeText(getShortUrl(result.id));
        copied = true;
      } catch {
        // clipboard unavailable; the link can still be copied from the list
      }
      onCreated({ id: result.id, url: target }, copied);
    } catch (err) {
      setErrors(
        err.status === 409
          ? { id: "That name is already taken" }
          : { form: err.message || "Couldn't create the link" }
      );
      setCreating(false);
      if (err.status === 409) document.getElementById("new-id")?.select();
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div>
        <label htmlFor="new-url" className="mb-1.5 block text-sm font-medium">Destination</label>
        <div className={cn(field, "gap-2.5")}>
          <Link2 className="size-4 shrink-0 text-muted-foreground" />
          <input
            id="new-url"
            autoFocus
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="Paste a long URL"
            value={url}
            onChange={(e) => { setUrl(e.target.value); setErrors({}); }}
            readOnly={creating}
            aria-invalid={!!errors.url}
            className={bareInput}
          />
        </div>
        {errors.url && <p role="alert" className="mt-1.5 px-1 text-sm text-destructive">{errors.url}</p>}
      </div>

      <div>
        <label htmlFor="new-id" className="mb-1.5 block text-sm font-medium">
          Name <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <div className={field}>
          <span className="shrink-0 font-mono text-sm text-muted-foreground">{SHORT_HOST}/</span>
          <input
            id="new-id"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="custom-name"
            value={customId}
            onChange={(e) => { setCustomId(e.target.value); setErrors({}); }}
            readOnly={creating}
            aria-invalid={!!errors.id}
            className={cn(bareInput, "font-mono")}
          />
        </div>
        {errors.id ? (
          <p role="alert" className="mt-1.5 px-1 text-sm text-destructive">{errors.id}</p>
        ) : (
          <p className="mt-1.5 px-1 text-xs text-muted-foreground">Leave empty to get a random one.</p>
        )}
      </div>

      {errors.form && <p role="alert" className="px-1 text-sm text-destructive">{errors.form}</p>}

      <Button type="submit" disabled={creating || !url.trim()} className="h-11 w-full">
        {creating ? <RotateCw className="animate-spin" /> : null}
        {creating ? "Creating" : "Create short link"}
        {!creating && <ArrowRight />}
      </Button>
    </form>
  );
}
