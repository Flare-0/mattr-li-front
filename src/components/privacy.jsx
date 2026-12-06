import { createContext, useContext, useLayoutEffect, useRef } from "react";
import { formatNumber } from "@/lib/format";
import { gsap, mask, reducedMotion, scrambleTo } from "@/lib/motion";

// True while screenshot mode is on: data is scrambled, then blurred.
export const PrivacyContext = createContext(false);
export const usePrivacy = () => useContext(PrivacyContext);

// One shared observer tracks which private elements are on screen, so only those
// animate. Asking each element for its position instead would force a layout per element.
const onScreen = new WeakSet();
const observer =
  typeof IntersectionObserver === "function"
    ? new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (e.isIntersecting) onScreen.add(e.target);
          else onScreen.delete(e.target);
        }
      })
    : null;

// Text that scrambles into nonsense and blurs in screenshot mode, and scrambles back after.
// The real value is not in the DOM while hidden. Pass `number` to also count up on change.
// `scrambleIn` plays the scramble when the text first appears. The blur itself is CSS
// (see [data-masked] in index.css), which is far cheaper than a filter per element.
export function Private({ text, number, as: Tag = "span", scrambleIn = false, hide = true, ...props }) {
  const privacy = usePrivacy() && hide;
  const ref = useRef(null);
  const state = useRef({ init: false, masked: false, number: null });
  const real = number != null ? formatNumber(number) : String(text ?? "");

  useLayoutEffect(() => {
    if (!hide || !observer) return;
    const el = ref.current;
    observer.observe(el);
    return () => observer.unobserve(el);
  }, [hide]);

  useLayoutEffect(() => {
    const el = ref.current;
    const s = state.current;
    const tweens = [];
    let timer;
    // Never depend on animation frames to finish hiding or restoring data:
    // a throttled or background tab may not deliver them.
    const settle = (text, masked, after = 700) => {
      timer = setTimeout(() => {
        tweens.forEach((t) => t?.kill());
        el.textContent = text;
        if (masked) el.dataset.masked = "1";
      }, after);
    };
    const first = !s.init;
    s.init = true;
    const animate = !first && !reducedMotion() && onScreen.has(el);

    if (privacy) {
      if (s.masked || !animate) {
        el.textContent = mask(real);
        el.dataset.masked = "1";
      } else {
        const hidden = mask(real);
        tweens.push(scrambleTo(el, el.textContent, hidden, {
          duration: 0.5,
          onComplete: () => { el.dataset.masked = "1"; },
        }));
        settle(hidden, true);
      }
      s.masked = true;
    } else if (s.masked) {
      delete el.dataset.masked;
      if (animate) {
        tweens.push(scrambleTo(el, el.textContent, real, { duration: 0.6 }));
        settle(real, false);
      } else el.textContent = real;
      s.masked = false;
    } else if (number != null && s.number !== number && !reducedMotion()) {
      const counter = { v: first ? 0 : s.number ?? 0 };
      let shown = null;
      tweens.push(gsap.to(counter, {
        v: number,
        duration: 0.8,
        ease: "power3.out",
        onUpdate: () => {
          const next = Math.round(counter.v);
          if (next !== shown) el.textContent = formatNumber((shown = next));
        },
      }));
      settle(real, false, 950);
    } else if (first && scrambleIn && !reducedMotion()) {
      tweens.push(scrambleTo(el, mask(real), real, { duration: 0.7 }));
      settle(real, false, 850);
    } else {
      el.textContent = real;
    }
    s.number = number;

    return () => {
      clearTimeout(timer);
      tweens.forEach((t) => t?.kill());
      // A scramble cut short must still end up hidden.
      if (state.current.masked) el.dataset.masked = "1";
    };
  }, [privacy, real, number, scrambleIn]);

  return <Tag ref={ref} {...props} />;
}

// Blurs a whole block (a chart, the map) in screenshot mode, after the text has scrambled.
export function usePrivateBlur(ref) {
  const privacy = usePrivacy();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (privacy) el.dataset.blurred = "1";
    else delete el.dataset.blurred;
  }, [privacy, ref]);
}
