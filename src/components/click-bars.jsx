import { cn } from "@/lib/utils";

const dayLabel = (d) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });

// Bar chart of clicks per day. `buckets` comes from dailyBuckets().
export function ClickBars({ buckets, className, labels = false }) {
  const max = Math.max(1, ...buckets.map((b) => b.count));
  const total = buckets.reduce((n, b) => n + b.count, 0);

  return (
    <div className={className}>
      <div
        role="img"
        aria-label={`${total} clicks in the last ${buckets.length} days`}
        className={cn("flex h-full items-end", labels ? "gap-1" : "gap-px")}
      >
        {buckets.map((b) => (
          <div
            key={b.date.getTime()}
            title={`${dayLabel(b.date)}: ${b.count} ${b.count === 1 ? "click" : "clicks"}`}
            className="flex h-full flex-1 items-end"
          >
            <div
              className={cn(
                "w-full rounded-[2px] transition-[height] duration-300",
                b.count ? "bg-chart-1" : "bg-foreground/30"
              )}
              style={{ height: b.count ? `${Math.max(12, (b.count / max) * 100)}%` : "2px" }}
            />
          </div>
        ))}
      </div>
      {labels && (
        <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
          <span>{dayLabel(buckets[0].date)}</span>
          <span>Today</span>
        </div>
      )}
    </div>
  );
}
