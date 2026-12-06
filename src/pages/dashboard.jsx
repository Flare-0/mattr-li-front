import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpDown, CircleAlert, Link2, LogOut, Moon, Plus, RotateCw, Search, Sun, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { ClickBars } from "@/components/click-bars";
import { ClickInfoPane, ClicksPane, EmptyState, Pane, PaneHeader, PaneTitle } from "@/components/click-panes";
import { CreateLink } from "@/components/create-link";
import { CopyButton, IconButton } from "@/components/icon-button";
import { useToast } from "@/components/toast";
import { deleteUrl, getShortUrl, getUrlData, listUrls, SHORT_HOST } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { clickCount, dailyBuckets, formatNumber, splitUrl } from "@/lib/format";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 50;
const SORTS = { recent: "Default order", clicks: "Most clicks", name: "Name (A–Z)" };

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const toggle = () => {
    const next = !dark;
    const root = document.documentElement;
    // Switch every colour in one frame instead of letting each element run its own transition.
    root.classList.add("theme-switching");
    root.classList.toggle("dark", next);
    void root.offsetHeight;
    setTimeout(() => root.classList.remove("theme-switching"), 0);
    localStorage.setItem("theme", next ? "dark" : "light");
    setDark(next);
  };
  return [dark, toggle];
}

function LinkCard({ item, selected, flash, onSelect }) {
  const { host, rest } = splitUrl(item.url);
  const buckets = useMemo(() => (item.clicks ? dailyBuckets(item.clicks, 14) : null), [item.clicks]);
  const count = clickCount(item);

  return (
    <li
      className={cn(
        "group relative rounded-xl ring-1 transition-colors",
        selected ? "bg-background ring-border lg:bg-muted lg:ring-foreground" : "bg-background ring-border hover:bg-muted/60",
        flash && "row-flash"
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(item)}
        aria-current={selected ? "true" : undefined}
        aria-label={`${item.id}, ${count} clicks, goes to ${host}`}
        className="block w-full rounded-xl p-3 pr-11 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="block truncate font-mono text-sm font-medium">
          <span className="text-muted-foreground">/</span>{item.id}
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground" title={item.url}>
          <span className="text-foreground">{host}</span>{rest}
        </span>
        <span className="mt-2.5 flex items-end justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            <span className="text-sm font-semibold text-foreground tabular-nums">{formatNumber(count)}</span>{" "}
            {count === 1 ? "click" : "clicks"}
          </span>
          {buckets && <ClickBars buckets={buckets} className="h-5 w-24" />}
        </span>
      </button>
      <CopyButton
        text={getShortUrl(item.id)}
        toastLabel={`Copied ${SHORT_HOST}/${item.id}`}
        className="absolute top-1.5 right-1.5"
      />
    </li>
  );
}

function DeleteDialog({ item, busy, onCancel, onConfirm }) {
  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && !busy && onCancel()}>
      <DialogContent showCloseButton={false} className="gap-5 ring-border sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="leading-normal">Delete this link?</DialogTitle>
          <DialogDescription>
            <span className="font-mono text-foreground">{SHORT_HOST}/{item?.id}</span> will stop working and its
            click history will be lost. This can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild><Button variant="outline" disabled={busy}>Cancel</Button></DialogClose>
          <Button onClick={onConfirm} disabled={busy} className="bg-destructive text-primary-foreground hover:bg-destructive/85">
            {busy && <RotateCw className="animate-spin" />}Delete link
          </Button>
        </DialogFooter>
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

  const [createOpen, setCreateOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [flashId, setFlashId] = useState(null);

  const searchRef = useRef(null);
  const { logout } = useAuth();
  const toast = useToast();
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

  // "/" jumps to search, "n" starts a new link.
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target.closest?.("input, textarea, [contenteditable], [role=dialog]")) return;
      if (e.key === "/") {
        e.preventDefault();
        setView("links");
        searchRef.current?.focus();
      } else if (e.key === "n") {
        e.preventDefault();
        setCreateOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
    toast(copied ? `Created and copied ${SHORT_HOST}/${link.id}` : `Created ${SHORT_HOST}/${link.id}`);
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
      toast(`Deleted /${id}`);
    } catch (err) {
      toast(err.message || "Couldn't delete the link", "error");
    }
    setDeleting(false);
  };

  const totalClicks = useMemo(() => urls.reduce((n, u) => n + clickCount(u), 0), [urls]);
  const more = cursor ? "+" : "";

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 px-4 pt-1">
        <img src="/mattr.svg" alt="" className="size-7 rounded-lg" />
        <span className="font-semibold tracking-tight">Dash</span>
        <span className="hidden rounded-full bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground sm:inline">
          {SHORT_HOST}
        </span>
        <div className="flex-1" />
        {!loading && !error && (
          <span className="hidden text-sm text-muted-foreground tabular-nums md:inline">
            {formatNumber(urls.length)}{more} {urls.length === 1 ? "link" : "links"} · {formatNumber(totalClicks)}{more} clicks
          </span>
        )}
        <IconButton label={dark ? "Switch to light theme" : "Switch to dark theme"} side="bottom" onClick={toggleTheme}>
          {dark ? <Sun /> : <Moon />}
        </IconButton>
        <Button variant="ghost" size="sm" onClick={logout} aria-label="Sign out">
          <LogOut /><span className="hidden sm:inline">Sign out</span>
        </Button>
      </header>

      <main className="flex min-h-0 flex-1 gap-3 p-3">
        <Pane show={view === "links"} aria-label="Links" className="w-full lg:w-80 xl:w-[22rem]">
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
              <ul className="space-y-2" aria-busy="true" aria-label="Loading links">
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
                <ul className="space-y-2">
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

      <DeleteDialog item={toDelete} busy={deleting} onCancel={() => setToDelete(null)} onConfirm={confirmDelete} />
    </div>
  );
}
