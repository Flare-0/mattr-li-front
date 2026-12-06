import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowUpDown, Camera, CircleAlert, Keyboard, Link2, LogOut, Moon, Plus, RotateCw, Search, Sun, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { ClickBars } from "@/components/click-bars";
import { ClickInfoPane, ClicksPane, EmptyState, Pane, PaneHeader, PaneTitle } from "@/components/click-panes";
import { CreateLink } from "@/components/create-link";
import { CopyButton, IconButton } from "@/components/icon-button";
import { Private, PrivacyContext, usePrivacy } from "@/components/privacy";
import { useCopy, useToast } from "@/components/toast";
import { deleteUrl, getShortUrl, getUrlData, listUrls, SHORT_HOST } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { clickCount, dailyBuckets, splitUrl } from "@/lib/format";
import { gsap, reducedMotion, useEnter } from "@/lib/motion";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 50;
const SORTS = { recent: "Default order", clicks: "Most clicks", name: "Name (A–Z)" };
const SHORTCUTS = [
  ["↑ ↓", "Move through links or clicks"],
  ["← →", "Switch between Links and Clicks"],
  ["Enter", "Open the selected item"],
  ["/", "Search links"],
  ["N", "New link"],
  ["C", "Copy the selected short link"],
  ["O", "Open the selected short link"],
  ["R", "Refresh"],
  ["Del", "Delete the selected link"],
  ["S", "Screenshot mode"],
  ["T", "Switch theme"],
  ["?", "Show this list"],
];

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const toggle = useCallback(() => {
    const root = document.documentElement;
    const next = !root.classList.contains("dark");
    // Switch every colour in one frame instead of letting each element run its own transition.
    root.classList.add("theme-switching");
    root.classList.toggle("dark", next);
    void root.offsetHeight;
    setTimeout(() => root.classList.remove("theme-switching"), 0);
    localStorage.setItem("theme", next ? "dark" : "light");
    setDark(next);
  }, []);
  return [dark, toggle];
}

function LinkCard({ item, selected, flash, onSelect }) {
  const privacy = usePrivacy();
  const { host, rest } = splitUrl(item.url);
  const buckets = useMemo(() => (item.clicks ? dailyBuckets(item.clicks, 14) : null), [item.clicks]);
  const count = clickCount(item);

  return (
    <li
      data-link-id={item.id}
      className={cn(
        "group relative rounded-xl ring-1 transition-colors",
        selected ? "bg-background ring-border lg:bg-muted lg:ring-foreground" : "bg-background ring-border hover:bg-muted/60",
        flash && "row-flash"
      )}
    >
      <button
        type="button"
        data-press="parent"
        onClick={() => onSelect(item)}
        aria-current={selected ? "true" : undefined}
        aria-label={privacy ? "Hidden link" : `${item.id}, ${count} clicks, goes to ${host}`}
        className="block w-full rounded-xl p-3 pr-11 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="block truncate font-mono text-sm font-medium">
          <span className="text-muted-foreground">/</span><Private text={item.id} />
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground" title={privacy ? undefined : item.url}>
          <Private text={host} className="text-foreground" /><Private text={rest} />
        </span>
        <span className="mt-2.5 flex items-end justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            <Private number={count} className="text-sm font-semibold text-foreground tabular-nums" />{" "}
            {count === 1 ? "click" : "clicks"}
          </span>
          {buckets && <ClickBars buckets={buckets} className="h-5 w-24" />}
        </span>
      </button>
      <CopyButton
        text={getShortUrl(item.id)}
        toastLabel={privacy ? "Short link copied" : `Copied ${SHORT_HOST}/${item.id}`}
        className="absolute top-1.5 right-1.5"
      />
    </li>
  );
}

// Dialog bodies cascade in when they open.
function Cascade({ className, children }) {
  const ref = useRef(null);
  useEnter(ref, [], { y: 12, stagger: 0.06, duration: 0.5 });
  return <div ref={ref} className={className}>{children}</div>;
}

function DeleteDialog({ item, busy, onCancel, onConfirm }) {
  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && !busy && onCancel()}>
      <DialogContent showCloseButton={false} className="ring-border sm:max-w-sm">
        <Cascade className="grid gap-5">
          <DialogHeader>
            <DialogTitle className="leading-normal">Delete this link?</DialogTitle>
            <DialogDescription>
              <span className="font-mono text-foreground">{SHORT_HOST}/<Private text={item?.id} /></span> will stop working and its
              click history will be lost. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline" disabled={busy}>Cancel</Button></DialogClose>
            <Button onClick={onConfirm} disabled={busy} autoFocus className="bg-destructive text-primary-foreground hover:bg-destructive/85">
              {busy && <RotateCw className="animate-spin" />}Delete link
            </Button>
          </DialogFooter>
        </Cascade>
      </DialogContent>
    </Dialog>
  );
}

function ShortcutsDialog({ open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-4 ring-border sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="leading-normal">Keyboard shortcuts</DialogTitle>
          <DialogDescription>Everything here works without the mouse.</DialogDescription>
        </DialogHeader>
        <Cascade className="divide-y">
          {SHORTCUTS.map(([keys, label]) => (
            <div key={keys} className="flex items-center justify-between gap-4 py-2 text-sm">
              <span>{label}</span>
              <kbd className="shrink-0 rounded-md border px-2 py-0.5 font-mono text-xs text-muted-foreground">{keys}</kbd>
            </div>
          ))}
        </Cascade>
      </DialogContent>
    </Dialog>
  );
}

export function Dashboard() {
  const [urls, setUrls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [cursor, setCursor] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("recent");

  const [selectedId, setSelectedId] = useState(null);
  const [details, setDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [clickIndex, setClickIndex] = useState(0);
  // Which pane is on screen below the lg breakpoint, where only one fits.
  const [view, setView] = useState("links");
  // Which pane the arrow keys drive; null until the keyboard is used.
  const [keyPane, setKeyPane] = useState(null);

  const [privacy, setPrivacy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [flashId, setFlashId] = useState(null);

  const searchRef = useRef(null);
  const headerRef = useRef(null);
  const mainRef = useRef(null);
  const linkListRef = useRef(null);
  const logoRef = useRef(null);
  const themeIconRef = useRef(null);
  const { logout } = useAuth();
  const toast = useToast();
  const copy = useCopy();
  const [dark, toggleTheme] = useTheme();

  const loadUrls = useCallback(async () => {
    setRefreshing(true);
    setError("");
    try {
      const data = await listUrls(null, PAGE_SIZE);
      setUrls(data.items || []);
      setCursor(data.hasMore && data.cursor ? data.cursor : null);
    } catch (err) {
      if (err.status === 401) return logout();
      setError(err.message || "Couldn't load your links");
    }
    setLoading(false);
    setRefreshing(false);
  }, [logout]);

  useEffect(() => { loadUrls(); }, [loadUrls]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? urls.filter((u) => u.id?.toLowerCase().includes(q) || u.url?.toLowerCase().includes(q))
      : [...urls];
    if (sort === "clicks") list.sort((a, b) => clickCount(b) - clickCount(a));
    if (sort === "name") list.sort((a, b) => String(a.id).localeCompare(String(b.id)));
    return list;
  }, [urls, query, sort]);

  // Fall back to the first link so the other panes are never empty on wide screens.
  const selected = urls.find((u) => u.id === selectedId) || visible[0] || null;
  const activeId = selected?.id ?? null;

  useEffect(() => { setClickIndex(0); }, [activeId]);

  useEffect(() => {
    if (!activeId) return;
    let cancelled = false;
    setDetails((d) => (d?.id === activeId ? d : null));
    setDetailsError("");
    setDetailsLoading(true);
    getUrlData(activeId)
      .then((data) => { if (!cancelled) setDetails({ ...data, id: activeId }); })
      .catch((err) => { if (!cancelled) setDetailsError(err.message || "Couldn't load clicks"); })
      .finally(() => { if (!cancelled) setDetailsLoading(false); });
    return () => { cancelled = true; };
  }, [activeId, reloadKey]);

  const record = details?.id === activeId ? details : selected;
  const clicks = useMemo(
    () => [...(record?.clicks || [])].sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0)),
    [record]
  );

  // Entrances: header drops in, panes rise one after another, link cards cascade.
  useEnter(headerRef, [], { selector: ":scope > :not(img)", y: -18, stagger: 0.05, duration: 0.7, ease: "expo.out" });
  useEnter(mainRef, [], { y: 36, scale: 0.97, stagger: 0.1, duration: 0.9, ease: "expo.out", delay: 0.1 });
  useEnter(linkListRef, [loading, sort], { y: 18, stagger: 0.05, delay: loading ? 0 : 0.15 });

  useLayoutEffect(() => {
    if (reducedMotion()) return;
    const tween = gsap.from(logoRef.current, { rotate: -220, scale: 0, duration: 1.1, ease: "elastic.out(1, 0.55)", clearProps: "transform" });
    return () => { tween.progress(1).kill(); };
  }, []);

  const spinLogo = () => {
    if (reducedMotion()) return;
    gsap.fromTo(logoRef.current, { rotate: 0 }, { rotate: 360, duration: 0.9, ease: "back.out(1.6)", overwrite: true, clearProps: "transform" });
  };

  const switchTheme = useCallback(() => {
    toggleTheme();
    if (themeIconRef.current && !reducedMotion()) {
      gsap.fromTo(themeIconRef.current, { rotate: -120, scale: 0.4 }, { rotate: 0, scale: 1, duration: 0.7, ease: "elastic.out(1, 0.5)", clearProps: "transform" });
    }
  }, [toggleTheme]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const data = await listUrls(cursor, PAGE_SIZE);
      setUrls((prev) => {
        const seen = new Set(prev.map((u) => u.id));
        return [...prev, ...(data.items || []).filter((u) => !seen.has(u.id))];
      });
      setCursor(data.hasMore && data.cursor ? data.cursor : null);
    } catch (err) {
      toast(err.message || "Couldn't load more links", "error");
    }
    setLoadingMore(false);
  };

  const selectLink = (item) => {
    setSelectedId(item.id);
    setView("clicks");
  };

  const handleCreated = (link, copied) => {
    setUrls((prev) => [{ ...link, clicks: [], totalClicks: 0 }, ...prev.filter((u) => u.id !== link.id)]);
    setCreateOpen(false);
    setQuery("");
    setSelectedId(link.id);
    setFlashId(link.id);
    setTimeout(() => setFlashId((id) => (id === link.id ? null : id)), 2300);
    const name = privacy ? "the link" : `${SHORT_HOST}/${link.id}`;
    toast(copied ? `Created and copied ${name}` : `Created ${name}`);
  };

  const confirmDelete = async () => {
    const { id } = toDelete;
    setDeleting(true);
    try {
      await deleteUrl(id);
      setUrls((prev) => prev.filter((u) => u.id !== id));
      if (id === activeId) {
        setSelectedId(null);
        setView("links");
      }
      setToDelete(null);
      toast(privacy ? "Link deleted" : `Deleted /${id}`);
    } catch (err) {
      toast(err.message || "Couldn't delete the link", "error");
    }
    setDeleting(false);
  };

  const privacyRef = useRef(false);
  const togglePrivacy = useCallback(() => {
    const next = !privacyRef.current;
    privacyRef.current = next;
    setPrivacy(next);
    toast(next ? "Screenshot mode on: data is hidden" : "Screenshot mode off");
  }, [toast]);

  // Keyboard: arrows move the selection, single letters run actions.
  const keys = useRef({});
  keys.current = { visible, activeId, selected, clicks, clickIndex, keyPane, view, loadUrls, switchTheme, togglePrivacy, copy, privacy };

  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target.closest?.("input, textarea, select, [contenteditable], [role=dialog], [role=menu]")) return;
      const k = keys.current;
      const pane = k.keyPane || (k.view === "links" ? "links" : "clicks");
      const step = (delta, toEdge) => {
        if (pane === "links") {
          if (!k.visible.length) return;
          const i = k.visible.findIndex((u) => u.id === k.activeId);
          const next = toEdge ? (delta > 0 ? k.visible.length - 1 : 0) : Math.min(k.visible.length - 1, Math.max(0, i + delta));
          setSelectedId(k.visible[next].id);
        } else if (k.clicks.length) {
          setClickIndex(toEdge ? (delta > 0 ? k.clicks.length - 1 : 0) : Math.min(k.clicks.length - 1, Math.max(0, k.clickIndex + delta)));
        }
        setKeyPane(pane);
      };
      const goLinks = () => { setKeyPane("links"); setView("links"); };
      const goClicks = () => { setKeyPane("clicks"); setView((v) => (v === "links" ? "clicks" : v)); };

      const actions = {
        ArrowDown: () => step(1),
        ArrowUp: () => step(-1),
        j: () => step(1),
        k: () => step(-1),
        Home: () => step(-1, true),
        End: () => step(1, true),
        ArrowRight: goClicks,
        l: goClicks,
        ArrowLeft: goLinks,
        h: goLinks,
        Enter: () => {
          if (e.target.closest?.("button, a")) return false;
          if (pane === "links") goClicks();
          else setView("info");
        },
        "/": () => { setView("links"); searchRef.current?.focus(); },
        n: () => setCreateOpen(true),
        "?": () => setHelpOpen(true),
        s: () => k.togglePrivacy(),
        t: () => k.switchTheme(),
        r: () => { k.loadUrls(); setReloadKey((n) => n + 1); },
        c: () => { if (k.selected) k.copy(getShortUrl(k.selected.id), k.privacy ? "Short link copied" : `Copied ${SHORT_HOST}/${k.selected.id}`); },
        o: () => { if (k.selected) window.open(getShortUrl(k.selected.id), "_blank", "noopener,noreferrer"); },
        Delete: () => { if (k.selected) setToDelete(k.selected); },
      };
      const run = actions[e.key] || actions[e.key.toLowerCase()];
      if (!run) return;
      if (run() !== false) e.preventDefault();
    };
    const onPointer = () => setKeyPane(null);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  // Keep the keyboard selection on screen.
  useEffect(() => {
    if (!keyPane || !activeId) return;
    document.querySelector(`[data-link-id="${CSS.escape(activeId)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeId, keyPane]);
  useEffect(() => {
    if (keyPane !== "clicks") return;
    document.querySelector(`[data-click-index="${clickIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [clickIndex, keyPane]);

  const totalClicks = useMemo(() => urls.reduce((n, u) => n + clickCount(u), 0), [urls]);
  const more = cursor ? "+" : "";

  return (
    <PrivacyContext.Provider value={privacy}>
      <div className="flex h-dvh flex-col overflow-hidden">
        <header ref={headerRef} className="flex h-14 shrink-0 items-center gap-3 px-4 pt-1">
          <img ref={logoRef} src="/mattr.svg" alt="" onPointerEnter={spinLogo} className="size-7 rounded-lg will-change-transform" />
          <Private text="Dash" hide={false} scrambleIn className="font-semibold tracking-tight" />
          <span className="hidden rounded-full bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground sm:inline">
            {SHORT_HOST}
          </span>
          <div className="flex-1" />
          {!loading && !error && (
            <Private
              text={`${urls.length}${more} ${urls.length === 1 ? "link" : "links"} · ${totalClicks}${more} clicks`}
              className="hidden text-sm text-muted-foreground tabular-nums md:inline"
            />
          )}
          <IconButton
            label={privacy ? "Turn off screenshot mode" : "Screenshot mode: hide all data"}
            side="bottom"
            onClick={togglePrivacy}
            aria-pressed={privacy}
            className={privacy ? "bg-foreground text-background hover:bg-foreground/85 hover:text-background" : ""}
          >
            <Camera />
          </IconButton>
          <IconButton label="Keyboard shortcuts" side="bottom" onClick={() => setHelpOpen(true)} className="hidden lg:inline-flex">
            <Keyboard />
          </IconButton>
          <IconButton label={dark ? "Switch to light theme" : "Switch to dark theme"} side="bottom" onClick={switchTheme}>
            <span ref={themeIconRef} className="flex">{dark ? <Sun className="size-4" /> : <Moon className="size-4" />}</span>
          </IconButton>
          <Button variant="ghost" size="sm" onClick={logout} aria-label="Sign out">
            <LogOut /><span className="hidden sm:inline">Sign out</span>
          </Button>
        </header>

        <main ref={mainRef} className="flex min-h-0 flex-1 gap-3 p-3">
          <Pane show={view === "links"} active={keyPane === "links"} aria-label="Links" className="w-full lg:w-80 xl:w-[22rem]">
            <PaneHeader>
              <PaneTitle count={loading ? null : query.trim() ? `${visible.length} of ${urls.length}` : `${urls.length}${more}`}>
                Links
              </PaneTitle>
              <IconButton label="Refresh links" side="bottom" onClick={loadUrls} disabled={refreshing}>
                <RotateCw className={refreshing ? "animate-spin" : ""} />
              </IconButton>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label={`Sort: ${SORTS[sort]}`} title={`Sort: ${SORTS[sort]}`}>
                    <ArrowUpDown />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuRadioGroup value={sort} onValueChange={setSort}>
                    {Object.entries(SORTS).map(([value, label]) => (
                      <DropdownMenuRadioItem key={value} value={value}>{label}</DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button size="sm" onClick={() => setCreateOpen(true)} className="ml-1">
                <Plus />New
              </Button>
            </PaneHeader>

            <div className="shrink-0 p-3 pb-0">
              <label className="flex h-9 items-center gap-2 rounded-4xl border border-input bg-input/30 pr-1.5 pl-3 transition-colors focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
                <Search className="size-4 shrink-0 text-muted-foreground" />
                <span className="sr-only">Search links</span>
                <input
                  ref={searchRef}
                  type="search"
                  placeholder="Search links"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Escape") { setQuery(""); e.currentTarget.blur(); } }}
                  className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm [&::-webkit-search-cancel-button]:hidden"
                />
                {query ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => { setQuery(""); searchRef.current?.focus(); }}
                    className="rounded-full p-1.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                ) : (
                  <kbd className="mr-1.5 hidden rounded border px-1.5 font-mono text-[11px] text-muted-foreground lg:block">/</kbd>
                )}
              </label>
            </div>

            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3">
              {error && (
                <div role="alert" className="mb-3 rounded-xl bg-destructive/15 p-3 text-sm text-destructive">
                  <p className="flex items-start gap-2"><CircleAlert className="mt-0.5 size-4 shrink-0" />{error}</p>
                  <Button variant="outline" size="sm" className="mt-2.5" onClick={loadUrls} disabled={refreshing}>Try again</Button>
                </div>
              )}

              {loading ? (
                <ul ref={linkListRef} className="space-y-2" aria-busy="true" aria-label="Loading links">
                  {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-[5.5rem] rounded-xl" />)}
                </ul>
              ) : visible.length === 0 ? (
                !error && (query.trim() ? (
                  <EmptyState icon={Search} title={`No links match “${query.trim()}”`}>
                    <Button variant="outline" size="sm" className="mt-1" onClick={() => setQuery("")}>Clear search</Button>
                  </EmptyState>
                ) : (
                  <EmptyState icon={Link2} title="No links yet">
                    <p>Create your first short link to start tracking clicks.</p>
                    <Button size="sm" className="mt-3" onClick={() => setCreateOpen(true)}><Plus />New link</Button>
                  </EmptyState>
                ))
              ) : (
                <>
                  <ul ref={linkListRef} className="space-y-2">
                    {visible.map((item) => (
                      <LinkCard key={item.id} item={item} selected={item.id === activeId} flash={item.id === flashId} onSelect={selectLink} />
                    ))}
                  </ul>
                  {cursor && (
                    <Button variant="ghost" size="sm" onClick={loadMore} disabled={loadingMore} className="mt-3 self-center">
                      {loadingMore && <RotateCw className="animate-spin" />}
                      {loadingMore ? "Loading" : "Load more"}
                    </Button>
                  )}
                </>
              )}
            </div>
          </Pane>

          <ClicksPane
            show={view === "clicks"}
            active={keyPane === "clicks"}
            link={selected}
            record={record}
            clicks={clicks}
            loading={detailsLoading}
            error={detailsError}
            onRefresh={() => setReloadKey((k) => k + 1)}
            clickIndex={clickIndex}
            onSelectClick={(i) => { setClickIndex(i); setView("info"); }}
            onDelete={setToDelete}
            onBack={() => setView("links")}
          />

          <ClickInfoPane
            show={view === "info"}
            link={selected}
            clicks={clicks}
            index={Math.min(clickIndex, Math.max(0, clicks.length - 1))}
            onIndex={setClickIndex}
            onBack={() => setView("clicks")}
            loading={loading || detailsLoading}
          />
        </main>

        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="gap-5 ring-border sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="leading-normal">New short link</DialogTitle>
              <DialogDescription>It&apos;s copied to your clipboard as soon as it&apos;s created.</DialogDescription>
            </DialogHeader>
            <CreateLink onCreated={handleCreated} />
          </DialogContent>
        </Dialog>

        <ShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} />
        <DeleteDialog item={toDelete} busy={deleting} onCancel={() => setToDelete(null)} onConfirm={confirmDelete} />
      </div>
    </PrivacyContext.Provider>
  );
}
