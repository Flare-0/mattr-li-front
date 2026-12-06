import { useLayoutEffect, useMemo, useRef } from "react";
import { Private, usePrivacy, usePrivateBlur } from "@/components/privacy";
import { clickLocation, formatNumber } from "@/lib/format";
import { gsap, reducedMotion } from "@/lib/motion";

// Land mask for a 96 x 36 dot grid (3.75° cells, 80°N to 55°S), one bit per cell.
const COLS = 96;
const ROWS = 36;
const TOP_LAT = 80;
const STEP = 3.75;
const LAND_BITS =
  "AAAA/v8HGAAAAAAAAIAAAP4HAICAHwAAYABOP/4BwAD0//8H4///c3wA8Of3////4P//YBwA3P//////YPh/WAAA3v////8JAOD/+QCAzP///w8GAMD/+wGg/v///z8AAID/XwOA/////x8AAID/fwAA9/z//w8AAID/DwDANN///yIAAID/DwBAhP///zUAAAD+BwDAB/7//wgAAAB+AADg/////wEAAAA4BADw/x3//wAAAAAwAgD4///4PgAAAADgCQDw/3s4DgEAAACAAwD4/x8QHAAAAAAAMgDw/z8QFAAAAAAA+ADg/x8gAAAAAAAA+AMA+A8ATAAAAAAA+AcA/AcAaAgAAAAA/D8A+AcACHEBAAAA+H8A+AMAYKAEAAAA+D8A8AcAAAgAAAAA8D8A+BcAAE4QAAAA4B8A+BEAAH8AAAAA4A8A8BEAwP8AAAAA4AcA8AEAwP8BAAAA4AcA4AAAgP8BAAAA4AIAIAAAgOAAAAAA8AEAAAAAAECAAAAAcAAAAAAAAIAAAAAAMAAAAAAAAAAwAAAAMAAAAAAEAAAAAAAAMAAAAAAAAAAA";

const LAND_DOTS = (() => {
  const bytes = atob(LAND_BITS);
  const dots = [];
  for (let i = 0; i < COLS * ROWS; i++) {
    if (bytes.charCodeAt(i >> 3) & (1 << (i & 7))) dots.push([(i % COLS) + 0.5, Math.floor(i / COLS) + 0.5]);
  }
  return dots;
})();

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
  const svg = useRef(null);
  usePrivateBlur(svg);
  const selectedCoords = coordsOf(selected);
  const selectedKey = selectedCoords && placeKey(selectedCoords);
  const placeKeys = places.map((p) => p.key).join("|");

  // The continents assemble dot by dot, once.
  useLayoutEffect(() => {
    if (!svg.current || reducedMotion()) return;
    const tween = gsap.from(svg.current.querySelectorAll("[data-land] circle"), {
      opacity: 0,
      scale: 0,
      transformOrigin: "50% 50%",
      duration: 0.5,
      ease: "back.out(2)",
      stagger: { amount: 0.9, from: "random" },
      clearProps: "opacity,transform",
    });
    return () => { tween.progress(1).kill(); };
  }, []);

  // Markers pop in when the set of places changes.
  useLayoutEffect(() => {
    if (!svg.current || reducedMotion()) return;
    const tween = gsap.from(svg.current.querySelectorAll("[data-marker]"), {
      scale: 0,
      transformOrigin: "50% 50%",
      duration: 0.7,
      ease: "elastic.out(1, 0.5)",
      stagger: 0.06,
      delay: 0.25,
      clearProps: "transform",
    });
    return () => { tween.progress(1).kill(); };
  }, [placeKeys]);

  // The selected place sends out a repeating pulse.
  useLayoutEffect(() => {
    const ring = svg.current?.querySelector("[data-pulse]");
    if (!ring || reducedMotion()) return;
    const tween = gsap.fromTo(
      ring,
      { scale: 1, opacity: 0.7, transformOrigin: "50% 50%" },
      { scale: 2.6, opacity: 0, duration: 1.5, ease: "power2.out", repeat: -1, repeatDelay: 0.2 }
    );
    return () => { tween.kill(); };
  }, [selectedKey, placeKeys]);

  if (places.length === 0) return null;

  const max = places[0].count;

  return (
    <figure className="rounded-xl bg-background p-3 ring-1 ring-border">
      <svg ref={svg} viewBox={`-1 -1 ${COLS + 2} ${ROWS + 2}`} className="block w-full" role="group" aria-label="Map of click locations">
        <g data-land className="fill-foreground/30" aria-hidden="true">
          {LAND_DOTS.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="0.3" />)}
        </g>
        {places.map((p) => {
          const [x, y] = project(...p.coords);
          const r = 0.8 + Math.sqrt(p.count / max) * 1.3;
          const active = p.key === selectedKey;
          const label = `${p.label}: ${formatNumber(p.count)} ${p.count === 1 ? "click" : "clicks"}`;
          return (
            <g
              key={p.key}
              role="button"
              tabIndex={0}
              aria-label={privacy ? "Hidden location" : label}
              aria-current={active ? "true" : undefined}
              onClick={() => onSelect(p.index)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(p.index); }
              }}
              className="group cursor-pointer outline-none"
            >
              {!privacy && <title>{label}</title>}
              <circle cx={x} cy={y} r={Math.max(r, 2.2)} fill="transparent" />
              {active && <circle data-pulse cx={x} cy={y} r={r + 0.9} className="fill-foreground/50" />}
              <circle
                data-marker
                cx={x}
                cy={y}
                r={r}
                strokeWidth="0.35"
                className={
                  active
                    ? "fill-foreground stroke-background"
                    : "fill-foreground/55 stroke-background transition-colors group-hover:fill-foreground group-focus-visible:fill-foreground"
                }
              />
              {active && <circle cx={x} cy={y} r={r + 0.9} fill="none" strokeWidth="0.3" className="stroke-foreground" />}
            </g>
          );
        })}
      </svg>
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
