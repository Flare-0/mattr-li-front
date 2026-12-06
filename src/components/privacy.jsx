import { createContext, useContext, useLayoutEffect, useRef } from "react";
import { formatNumber } from "@/lib/format";
import { gsap, mask, reducedMotion, scrambleTo } from "@/lib/motion";

// True while screenshot mode is on: data is scrambled, then blurred.
export const PrivacyContext = createContext(false);
export const usePrivacy = () => useContext(PrivacyContext);

const BLUR = "blur(5px)";

// Text that scrambles into nonsense and blurs in screenshot mode, and scrambles back after.
// The real value is not in the DOM while hidden. Pass `number` to also count up on change.
// `scrambleIn` plays the scramble when the text first appears.
export function Private({ text, number, as: Tag = "span", scrambleIn = false, hide = true, ...props }) {
  const privacy = usePrivacy() && hide;
  const ref = useRef(null);
  const state = useRef({ init: false, masked: false, number: null });
  const real = number != null ? formatNumber(number) : String(text ?? "");

  useLayoutEffect(() => {
    const el = ref.current;
    const s = state.current;
    const tweens = [];
    const first = !s.init;
    s.init = true;

    if (privacy) {
      if (first || s.masked) {
        el.textContent = mask(real);
        gsap.set(el, { filter: BLUR });
      } else {
        tweens.push(scrambleTo(el, el.textContent, mask(real), { duration: 0.5 }));
        tweens.push(gsap.to(el, { filter: BLUR, duration: 0.35, delay: reducedMotion() ? 0 : 0.5 }));
      }
      s.masked = true;
    } else if (s.masked) {
      tweens.push(gsap.to(el, { filter: "blur(0px)", duration: 0.25, clearProps: "filter" }));
      tweens.push(scrambleTo(el, el.textContent, real, { duration: 0.6 }));
      s.masked = false;
    } else if (number != null && s.number !== number && !reducedMotion()) {
      const counter = { v: first ? 0 : s.number ?? 0 };
      tweens.push(gsap.to(counter, {
        v: number,
        duration: 0.8,
        ease: "power3.out",
        onUpdate: () => { el.textContent = formatNumber(Math.round(counter.v)); },
      }));
    } else if (first && scrambleIn) {
      tweens.push(scrambleTo(el, mask(real), real, { duration: 0.7 }));
    } else {
      el.textContent = real;
    }
    s.number = number;

    return () => tweens.forEach((t) => t?.kill());
  }, [privacy, real, number, scrambleIn]);

  return <Tag ref={ref} {...props} />;
}

// Blurs a whole block (charts, the map) in screenshot mode, after the text has scrambled.
export function usePrivateBlur(ref) {
  const privacy = usePrivacy();
  const was = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const first = was.current === null;
    was.current = privacy;
    if (first) {
      if (privacy) gsap.set(el, { filter: "blur(7px)" });
      return;
    }
    const tween = privacy
      ? gsap.to(el, { filter: "blur(7px)", duration: 0.4, delay: reducedMotion() ? 0 : 0.45 })
      : gsap.to(el, { filter: "blur(0px)", duration: 0.3, clearProps: "filter" });
    return () => tween.kill();
  }, [privacy, ref]);
}
