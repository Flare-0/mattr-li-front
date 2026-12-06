import { useMemo } from "react";
import { ChevronDown, ChevronLeft, ChevronUp, CircleAlert, ExternalLink, Link2, MapPin, MousePointerClick, RotateCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ClickBars } from "@/components/click-bars";
import { ClickMap } from "@/components/click-map";
import { CopyButton, IconButton } from "@/components/icon-button";
import { getShortUrl, SHORT_HOST } from "@/lib/api";
import { clickCount, clickLocation, countryName, dailyBuckets, formatNumber, fullDate, timeAgo, topBy } from "@/lib/format";
import { cn } from "@/lib/utils";

const ipOf = (c) => c?.IP || c?.ip || "";
const ispOf = (c) => c?.ISP || c?.isp || "";

export function Pane({ show, className, children, ...props }) {
  return (
    <section className={cn(show ? "flex" : "hidden", "min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border bg-card lg:flex", className)} {...props}>
      {children}
    </section>
  );
}

export function PaneHeader({ className, children }) {
  return <div className={cn("flex h-14 shrink-0 items-center gap-1.5 border-b px-4", className)}>{children}</div>;
}

export function PaneTitle({ children, count }) {
  return (
    <h2 className="mr-auto flex min-w-0 items-baseline gap-2 text-base font-semibold tracking-tight">
      <span className="truncate">{children}</span>
      {count != null && <span className="text-sm font-normal text-muted-foreground tabular-nums">{count}</span>}
    </h2>
  );
}

function BackButton({ label, onClick }) {
  return (
    <Button variant="ghost" size="sm" onClick={onClick} className="-ml-2 lg:hidden">
      <ChevronLeft />{label}
    </Button>
  );
}

export function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-8 py-12 text-center">
      <div className="mb-1 flex size-11 items-center justify-center rounded-full bg-muted">
        <Icon className="size-5 text-muted-foreground" />
      </div>
      <p className="font-medium">{title}</p>
      {children && <div className="max-w-xs text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

function Stat({ label, value, title }) {
  return (
    <div className="min-w-0 rounded-xl bg-muted px-3 py-2" title={title}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 truncate text-base font-semibold tabular-nums">{value}</div>
    </div>
  );
}

// Middle pane: the selected link and every click it received.
export function ClicksPane({ show, link, record, clicks, loading, error, onRefresh, clickIndex, onSelectClick, onDelete, onBack }) {
  const buckets = useMemo(() => dailyBuckets(clicks, 14), [clicks]);
  const visitors = useMemo(() => new Set(clicks.map(ipOf).filter(Boolean)).size, [clicks]);
  const total = record ? Math.max(clickCount(record), clicks.length) : 0;
  const firstLoad = loading && !record?.clicks;

  return (
    <Pane show={show} aria-label="Clicks" className="w-full lg:w-[24rem] xl:w-[28rem]">
      <PaneHeader>
        <BackButton label="Links" onClick={onBack} />
        <PaneTitle count={link && !firstLoad ? formatNumber(total) : null}>Clicks</PaneTitle>
        {link && (
          <>
            <IconButton label="Refresh clicks" side="bottom" onClick={onRefresh} disabled={loading}>
              <RotateCw className={loading ? "animate-spin" : ""} />
            </IconButton>
            <IconButton label="Open short link" side="bottom" asChild>
              <a href={getShortUrl(link.id)} target="_blank" rel="noopener noreferrer"><ExternalLink /></a>
            </IconButton>
            <IconButton label="Delete link" side="bottom" onClick={() => onDelete(link)} className="hover:text-destructive">
              <Trash2 />
            </IconButton>
          </>
        )}
      </PaneHeader>

      {!link ? (
        <EmptyState icon={Link2} title="No link selected">Pick a link to see its clicks.</EmptyState>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <div className="space-y-3 border-b p-4">
            <div>
              <div className="flex items-center gap-1 font-mono text-sm font-medium">
                <span className="truncate"><span className="text-muted-foreground">{SHORT_HOST}/</span>{link.id}</span>
                <CopyButton text={getShortUrl(link.id)} toastLabel="Short link copied" className="shrink-0" />
              </div>
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                title={link.url}
                className="block truncate text-sm text-muted-foreground underline-offset-3 hover:text-foreground hover:underline"
              >
                {link.url}
              </a>
            </div>
            {firstLoad ? (
              <Skeleton className="h-[7.5rem] rounded-xl" />
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2">
                  <Stat label="Clicks" value={formatNumber(total)} />
                  <Stat label="Visitors" value={formatNumber(visitors)} title="Unique IP addresses" />
                  <Stat
                    label="Last click"
                    value={clicks[0]?.timestamp ? timeAgo(clicks[0].timestamp) : "Never"}
                    title={fullDate(clicks[0]?.timestamp)}
                  />
                </div>
                {clicks.length > 0 && <ClickBars buckets={buckets} labels className="h-20 pb-5" />}
              </>
            )}
          </div>

          {error && (
            <div role="alert" className="m-4 flex items-center gap-3 rounded-xl bg-destructive/15 px-4 py-3 text-sm text-destructive">
              <CircleAlert className="size-4 shrink-0" />
              <span className="min-w-0 flex-1">{error}</span>
              <Button variant="outline" size="sm" onClick={onRefresh}>Retry</Button>
            </div>
          )}

          {firstLoad ? (
            <ul aria-busy="true" className="p-2">
              {[...Array(6)].map((_, i) => (
                <li key={i} className="space-y-2 px-3 py-2.5">
                  <Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-28" />
                </li>
              ))}
            </ul>
          ) : clicks.length === 0 ? (
            !error && (
              <EmptyState icon={MousePointerClick} title="No clicks yet">
                Share the short link and every click will show up here.
              </EmptyState>
            )
          ) : (
            <ul className="space-y-0.5 p-2">
              {clicks.map((c, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => onSelectClick(i)}
                    aria-current={i === clickIndex ? "true" : undefined}
                    className={cn(
                      "flex w-full items-baseline justify-between gap-4 rounded-xl px-3 py-2.5 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                      i === clickIndex && "lg:bg-muted lg:hover:bg-muted"
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{clickLocation(c)}</span>
                      <span className="block truncate font-mono text-xs text-muted-foreground">{ipOf(c) || "No IP"}</span>
                    </span>
                    <time className="shrink-0 text-xs text-muted-foreground" title={fullDate(c.timestamp)}>
                      {timeAgo(c.timestamp)}
                    </time>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Pane>
  );
}

function InfoGroup({ title, children }) {
  return (
    <section>
      <h3 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h3>
      <dl className="divide-y rounded-xl bg-background px-4 ring-1 ring-border">{children}</dl>
    </section>
  );
}

function InfoRow({ label, value, mono, copy, children }) {
  if (!value && !children) return null;
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 py-1.5">
      <dt className="shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd className={cn("flex min-w-0 items-center gap-1 text-right text-sm font-medium", mono && "font-mono")}>
        {children || <span className="break-words">{value}</span>}
        {copy && value && <CopyButton text={String(value)} label={`Copy ${label.toLowerCase()}`} toastLabel={`${label} copied`} className="-mr-2 shrink-0" />}
      </dd>
    </div>
  );
}

const KNOWN_KEYS = new Set(["IP", "ip", "ISP", "isp", "timestamp", "latitude", "longitude", "country", "city", "region", "postalCode", "userAgent"]);

// Right pane: everything known about the selected click.
export function ClickInfoPane({ show, link, clicks, index, onIndex, onBack, loading }) {
  const click = clicks[index];
  const ip = ipOf(click);
  const sameVisitor = useMemo(() => (ip ? clicks.filter((c) => ipOf(c) === ip) : []), [clicks, ip]);
  const countries = useMemo(() => topBy(clicks, (c) => c.country, 5), [clicks]);
  const extras = click
    ? Object.entries(click).filter(([k, v]) => !KNOWN_KEYS.has(k) && v != null && v !== "" && typeof v !== "object")
    : [];
  const hasCoords = click?.latitude && click?.longitude;

  return (
    <Pane show={show} aria-label="Click info" className="flex-1">
      <PaneHeader>
        <BackButton label="Clicks" onClick={onBack} />
        <PaneTitle count={click ? `${index + 1} of ${formatNumber(clicks.length)}` : null}>Click info</PaneTitle>
        {click && (
          <>
            <IconButton label="Newer click" side="bottom" onClick={() => onIndex(index - 1)} disabled={index === 0}>
              <ChevronUp />
            </IconButton>
            <IconButton label="Older click" side="bottom" onClick={() => onIndex(index + 1)} disabled={index >= clicks.length - 1}>
              <ChevronDown />
            </IconButton>
          </>
        )}
      </PaneHeader>

      {!click ? (
        loading ? (
          <div className="space-y-4 p-6" aria-busy="true">
            <Skeleton className="h-16 w-2/3 rounded-xl" />
            <Skeleton className="h-36 rounded-xl" />
            <Skeleton className="h-36 rounded-xl" />
          </div>
        ) : (
          <EmptyState icon={MousePointerClick} title={link ? "Nothing to show yet" : "No click selected"}>
            {link ? "Details appear here once this link gets its first click." : "Pick a link, then a click, to see where it came from."}
          </EmptyState>
        )
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div key={`${link?.id}-${index}`} className="mx-auto max-w-2xl space-y-6 p-4 sm:p-6 animate-in fade-in duration-200">
            <div className="flex items-start gap-3.5">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
                <MapPin className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xl font-semibold tracking-tight">{clickLocation(click)}</p>
                <p className="text-sm text-muted-foreground">
                  {timeAgo(click.timestamp)}{fullDate(click.timestamp) && ` · ${fullDate(click.timestamp)}`}
                </p>
              </div>
            </div>

            <ClickMap clicks={clicks} selected={click} onSelect={onIndex} />

            <InfoGroup title="Location">
              <InfoRow label="City" value={click.city} />
              <InfoRow label="Region" value={click.region} />
              <InfoRow label="Country" value={click.country && `${countryName(click.country)} (${click.country})`} />
              <InfoRow label="Postal code" value={click.postalCode} />
              {hasCoords && (
                <InfoRow label="Coordinates" value={`${click.latitude}, ${click.longitude}`} mono copy />
              )}
              {!click.city && !click.region && !click.country && !click.postalCode && !hasCoords && (
                <InfoRow label="Location" value="Unknown" />
              )}
            </InfoGroup>

            <InfoGroup title="Network">
              <InfoRow label="IP address" value={ip || "Unknown"} mono copy={!!ip} />
              <InfoRow label="ISP" value={ispOf(click)} />
              <InfoRow label="Browser" value={click.userAgent} />
              {extras.map(([k, v]) => <InfoRow key={k} label={k} value={String(v)} />)}
            </InfoGroup>

            {sameVisitor.length > 1 && (
              <section>
                <h3 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Same visitor · {sameVisitor.length} clicks
                </h3>
                <ul className="divide-y overflow-hidden rounded-xl bg-background ring-1 ring-border">
                  {sameVisitor.slice(0, 8).map((c) => {
                    const i = clicks.indexOf(c);
                    return (
                      <li key={i}>
                        <button
                          type="button"
                          onClick={() => onIndex(i)}
                          disabled={i === index}
                          className="flex min-h-11 w-full items-center justify-between gap-4 px-4 text-left text-sm outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:font-medium disabled:hover:bg-transparent"
                        >
                          <span>{fullDate(c.timestamp) || "Unknown time"}</span>
                          <span className="text-xs text-muted-foreground">{i === index ? "This click" : timeAgo(c.timestamp)}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {countries.length > 0 && (
              <section>
                <h3 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Top countries for this link
                </h3>
                <ul className="space-y-1">
                  {countries.map(({ key, count }) => (
                    <li key={key} className="relative flex items-center justify-between overflow-hidden rounded-lg px-3 py-1.5 text-sm">
                      <span className="absolute inset-y-0 left-0 rounded-lg bg-foreground/20" style={{ width: `${(count / countries[0].count) * 100}%` }} />
                      <span className={cn("relative truncate", key === click.country && "font-medium")}>{countryName(key)}</span>
                      <span className="relative text-muted-foreground tabular-nums">{formatNumber(count)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      )}
    </Pane>
  );
}
