import { useLayoutEffect, useRef } from "react";
import { usePrivacy, usePrivateBlur } from "@/components/privacy";
import { gsap, reducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

const dayLabel = (d) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });

// Bar chart of clicks per day. `buckets` comes from dailyBuckets().
export function ClickBars({ buckets, className, labels = false }) {
  const privacy = usePrivacy();
  const chart = useRef(null);
  usePrivateBlur(chart);
  const max = Math.max(1, ...buckets.map((b) => b.count));
  const total = buckets.reduce((n, b) => n + b.count, 0);
  const signature = buckets.map((b) => b.count).join(",");

  // Bars grow from the baseline whenever the data changes.
  useLayoutEffect(() => {
    if (reducedMotion()) return;
    // The big chart staggers bar by bar; the small sparklines rise as one piece,
    // so a long list of links doesn't mean hundreds of tweens.
    const tween = gsap.from(labels ? chart.current.querySelectorAll("[data-bar]") : chart.current, {
      scaleY: 0,
      transformOrigin: "50% 100%",
      duration: labels ? 0.7 : 0.6,
      ease: "back.out(1.7)",
      stagger: labels ? 0.025 : 0,
      clearProps: "transform",
    });
    return () => { tween.progress(1).kill(); };
  }, [signature, labels]);

  return (
    <div className={className}>
      <div
        ref={chart}
        role="img"
        aria-label={privacy ? "Clicks chart hidden" : `${total} clicks in the last ${buckets.length} days`}
        className={cn("flex h-full items-end", labels ? "gap-1" : "gap-px")}
      >
        {buckets.map((b) => (
          <div
            key={b.date.getTime()}
            title={privacy ? undefined : `${dayLabel(b.date)}: ${b.count} ${b.count === 1 ? "click" : "clicks"}`}
            className="flex h-full flex-1 items-end"
          >
            <div
              data-bar
              className={cn("w-full rounded-[2px]", b.count ? "bg-chart-1" : "bg-foreground/30")}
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
