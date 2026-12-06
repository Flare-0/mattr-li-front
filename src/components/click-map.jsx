import { useId, useLayoutEffect, useMemo, useRef } from "react";
import { Private, usePrivacy, usePrivateBlur } from "@/components/privacy";
import { clickLocation, formatNumber } from "@/lib/format";
import { gsap, reducedMotion } from "@/lib/motion";

// Land mask for a 96 x 36 dot grid (3.75° cells, 80°N to 55°S), one bit per cell.
const COLS = 96;
const ROWS = 36;
const TOP_LAT = 80;
const STEP = 3.75;
const VIEW_W = COLS + 2;
const VIEW_H = ROWS + 2;
const LAND_BITS =
  "AAAA/v8HGAAAAAAAAIAAAP4HAICAHwAAYABOP/4BwAD0//8H4///c3wA8Of3////4P//YBwA3P//////YPh/WAAA3v////8JAOD/+QCAzP///w8GAMD/+wGg/v///z8AAID/XwOA/////x8AAID/fwAA9/z//w8AAID/DwDANN///yIAAID/DwBAhP///zUAAAD+BwDAB/7//wgAAAB+AADg/////wEAAAA4BADw/x3//wAAAAAwAgD4///4PgAAAADgCQDw/3s4DgEAAACAAwD4/x8QHAAAAAAAMgDw/z8QFAAAAAAA+ADg/x8gAAAAAAAA+AMA+A8ATAAAAAAA+AcA/AcAaAgAAAAA/D8A+AcACHEBAAAA+H8A+AMAYKAEAAAA+D8A8AcAAAgAAAAA8D8A+BcAAE4QAAAA4B8A+BEAAH8AAAAA4A8A8BEAwP8AAAAA4AcA8AEAwP8BAAAA4AcA4AAAgP8BAAAA4AIAIAAAgOAAAAAA8AEAAAAAAECAAAAAcAAAAAAAAIAAAAAAMAAAAAAAAAAwAAAAMAAAAAAEAAAAAAAAMAAAAAAAAAAA";

// Every land dot in one path, so the continents are a single element to paint.
const LAND_PATH = (() => {
  const bytes = atob(LAND_BITS);
  let d = "";
  for (let i = 0; i < COLS * ROWS; i++) {
    if (!(bytes.charCodeAt(i >> 3) & (1 << (i & 7)))) continue;
    const x = (i % COLS) + 0.5;
    const y = Math.floor(i / COLS) + 0.5;
    d += `M${x - 0.3} ${y}a.3.3 0 1 0 .6 0a.3.3 0 1 0-.6 0`;
  }
  return d;
})();

// The reveal plays once per visit, not every time the map remounts.
let revealed = false;

const project = (lat, lon) => [(lon + 180) / STEP, (TOP_LAT - lat) / STEP];
const coordsOf = (c) => {
  const lat = parseFloat(c?.latitude);
  const lon = parseFloat(c?.longitude);
  return Number.isFinite(lat) && Number.isFinite(lon) ? [lat, lon] : null;
};
const placeKey = ([lat, lon]) => `${lat.toFixed(1)},${lon.toFixed(1)}`;

// Dot-matrix world map with one marker per place clicks came from.
export function ClickMap({ clicks, selected, onSelect }) {
  const places = useMemo(() => {
    const byKey = new Map();
    clicks.forEach((c, index) => {
      const coords = coordsOf(c);
      if (!coords) return;
      const key = placeKey(coords);
      const place = byKey.get(key);
      if (place) place.count++;
      else byKey.set(key, { key, coords, count: 1, index, label: clickLocation(c) });
    });
    // Biggest first so smaller markers stay clickable on top.
    return [...byKey.values()].sort((a, b) => b.count - a.count);
  }, [clicks]);

  const privacy = usePrivacy();
  const clipId = useId();
  const wrap = useRef(null);
  const clipRect = useRef(null);
  const markers = useRef(null);
  usePrivateBlur(wrap);
  const selectedCoords = coordsOf(selected);
  const selectedKey = selectedCoords && placeKey(selectedCoords);
  const placeKeys = places.map((p) => p.key).join("|");

  // The continents wipe in from the left: one tween on one attribute.
  useLayoutEffect(() => {
    if (!clipRect.current || revealed || reducedMotion()) return;
    revealed = true;
    const tween = gsap.from(clipRect.current, { attr: { width: 0 }, duration: 1.1, ease: "power2.inOut" });
    return () => { tween.progress(1).kill(); };
  }, []);

  // Markers pop in when the set of places changes.
  useLayoutEffect(() => {
    if (!markers.current || reducedMotion()) return;
    const tween = gsap.from(markers.current.querySelectorAll("[data-marker]"), {
      scale: 0,
      transformOrigin: "50% 50%",
      duration: 0.5,
      ease: "back.out(2.5)",
      stagger: 0.05,
      clearProps: "transform",
    });
    return () => { tween.progress(1).kill(); };
  }, [placeKeys]);

  if (places.length === 0) return null;

  const max = places[0].count;
  const radius = (count) => 0.8 + Math.sqrt(count / max) * 1.3;
  const active = places.find((p) => p.key === selectedKey);
  const [ax, ay] = active ? project(...active.coords) : [0, 0];

  return (
    <figure className="rounded-xl bg-background p-3 ring-1 ring-border">
      <div ref={wrap} className="relative">
        {/* Static layer: promoted so marker animation never repaints the continents. */}
        <svg viewBox={`-1 -1 ${VIEW_W} ${VIEW_H}`} className="block w-full [will-change:transform]" aria-hidden="true">
          <clipPath id={clipId}>
            <rect ref={clipRect} x="-1" y="-1" width={VIEW_W} height={VIEW_H} />
          </clipPath>
          <path d={LAND_PATH} clipPath={`url(#${clipId})`} className="fill-foreground/30" />
        </svg>

        {/* The selected place pulses on the compositor, costing nothing per frame. */}
        {active && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute aspect-square -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${((ax + 1) / VIEW_W) * 100}%`,
              top: `${((ay + 1) / VIEW_H) * 100}%`,
              width: `${((radius(active.count) + 0.9) * 2 * 100) / VIEW_W}%`,
            }}
          >
            <span className="block size-full animate-ping rounded-full bg-foreground/50" />
          </span>
        )}

        <svg
          ref={markers}
          viewBox={`-1 -1 ${VIEW_W} ${VIEW_H}`}
          className="absolute inset-0 size-full"
          role="group"
          aria-label="Map of click locations"
        >
          {places.map((p) => {
            const [x, y] = project(...p.coords);
            const r = radius(p.count);
            const isActive = p.key === selectedKey;
            const label = `${p.label}: ${formatNumber(p.count)} ${p.count === 1 ? "click" : "clicks"}`;
            return (
              <g
                key={p.key}
                role="button"
                tabIndex={0}
                aria-label={privacy ? "Hidden location" : label}
                aria-current={isActive ? "true" : undefined}
                onClick={() => onSelect(p.index)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(p.index); }
                }}
                className="group cursor-pointer outline-none"
              >
                {!privacy && <title>{label}</title>}
                <circle cx={x} cy={y} r={Math.max(r, 2.2)} fill="transparent" />
                <circle
                  data-marker
                  cx={x}
                  cy={y}
                  r={r}
                  strokeWidth="0.35"
                  className={
                    isActive
                      ? "fill-foreground stroke-background"
                      : "fill-foreground/55 stroke-background group-hover:fill-foreground group-focus-visible:fill-foreground"
                  }
                />
                {isActive && <circle cx={x} cy={y} r={r + 0.9} fill="none" strokeWidth="0.3" className="stroke-foreground" />}
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="mt-2 flex items-center justify-between gap-3 px-1 text-xs text-muted-foreground">
        <span><Private number={places.length} /> {places.length === 1 ? "location" : "locations"}</span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-foreground ring-2 ring-foreground/40" />This click
          <span className="ml-2 size-2 rounded-full bg-foreground/55" />Other clicks
        </span>
      </figcaption>
    </figure>
  );
}
