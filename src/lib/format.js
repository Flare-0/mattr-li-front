export const clickCount = (item) => item?.totalClicks ?? item?.clicks?.length ?? 0;

export const formatNumber = (n) => new Intl.NumberFormat().format(n);

// "https://www.example.com/a/b?x=1" -> { host: "example.com", rest: "/a/b?x=1" }
export function splitUrl(u) {
  if (!u) return { host: "", rest: "" };
  try {
    const p = new URL(u);
    const rest = `${p.pathname}${p.search}${p.hash}`;
    return { host: p.hostname.replace(/^www\./, ""), rest: rest === "/" ? "" : rest };
  } catch {
    return { host: String(u), rest: "" };
  }
}

// Returns a normalized absolute URL, or null when the input isn't a plausible web address.
export function normalizeUrl(input) {
  const raw = input.trim();
  if (!raw || /\s/.test(raw)) return null;
  const withScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const p = new URL(withScheme);
    if (!/^https?:$/.test(p.protocol)) return null;
    if (!p.hostname.includes(".") && p.hostname !== "localhost") return null;
    return p.href;
  } catch {
    return null;
  }
}

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
const UNITS = [
  ["year", 31536000],
  ["month", 2592000],
  ["day", 86400],
  ["hour", 3600],
  ["minute", 60],
];

export function timeAgo(ts) {
  const t = new Date(ts).getTime();
  if (!ts || Number.isNaN(t)) return "Unknown time";
  const diff = (t - Date.now()) / 1000;
  for (const [unit, secs] of UNITS) {
    if (Math.abs(diff) >= secs) return rtf.format(Math.round(diff / secs), unit);
  }
  return "just now";
}

export function fullDate(ts) {
  const d = new Date(ts);
  return !ts || Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

// Click counts per local day for the last `days` days, oldest first.
export function dailyBuckets(clicks = [], days = 14) {
  const buckets = [];
  const index = new Map();
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const bucket = { date: d, count: 0 };
    index.set(dayKey(d), bucket);
    buckets.push(bucket);
  }
  for (const c of clicks) {
    const d = new Date(c?.timestamp);
    if (Number.isNaN(d.getTime())) continue;
    const bucket = index.get(dayKey(d));
    if (bucket) bucket.count++;
  }
  return buckets;
}

export function clicksSince(clicks = [], days) {
  const cutoff = Date.now() - days * 86400000;
  return clicks.reduce((n, c) => (new Date(c?.timestamp).getTime() >= cutoff ? n + 1 : n), 0);
}

let regionNames;
export function countryName(code) {
  if (!code) return "Unknown";
  try {
    regionNames ??= new Intl.DisplayNames(undefined, { type: "region" });
    return regionNames.of(code.toUpperCase()) || code;
  } catch {
    return code;
  }
}

export function clickLocation(c) {
  const country = c?.country ? countryName(c.country) : "";
  return [c?.city, country].filter(Boolean).join(", ") || "Unknown location";
}

// [{ key, count }] sorted by count, top `n`.
export function topBy(list = [], keyFn, n = 5) {
  const counts = new Map();
  for (const item of list) {
    const key = keyFn(item);
    if (key) counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, n);
}
