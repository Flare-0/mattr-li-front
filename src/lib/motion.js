import { useEffect, useLayoutEffect } from "react";
import gsap from "gsap";

export { gsap };

export const reducedMotion = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const pick = (set) => set[Math.floor(Math.random() * set.length)];

// A random character of the same kind, so scrambled text keeps roughly the same shape.
const randomChar = (c) => {
  if (!c || /\s/.test(c)) return c || "";
  if (/\d/.test(c)) return pick("0123456789");
  if (/[^\p{L}]/u.test(c)) return pick("#%&$@*+=");
  return pick(LETTERS);
};

export const mask = (text) => [...String(text)].map(randomChar).join("");

// Tweens an element's text from `from` to `to`, resolving characters left to right
// while the unresolved tail keeps flickering.
export function scrambleTo(el, from, to, { duration = 0.6, delay = 0, onComplete } = {}) {
  const a = [...String(from)];
  const b = [...String(to)];
  if (reducedMotion() || duration === 0) {
    el.textContent = b.join("");
    onComplete?.();
    return null;
  }
  const state = { p: 0 };
  let last = 0;
  return gsap.to(state, {
    p: 1,
    duration,
    delay,
    ease: "power2.inOut",
    onUpdate() {
      // Flickering text reads fine at ~20 updates a second; every frame is wasted layout.
      const now = performance.now();
      if (now - last < 45) return;
      last = now;
      const len = Math.round(a.length + (b.length - a.length) * state.p);
      const done = Math.floor(len * state.p);
      let out = "";
      for (let i = 0; i < len; i++) out += i < done ? b[i] ?? "" : randomChar(b[i] ?? a[i] ?? "x");
      el.textContent = out;
    },
    onComplete() {
      el.textContent = b.join("");
      onComplete?.();
    },
  });
}

// Staggered entrance for the children (or `selector` matches) of `ref`, replayed when `deps` change.
export function useEnter(ref, deps, { selector, y = 16, x = 0, scale, stagger = 0.045, duration = 0.6, ease = "power3.out", delay = 0, limit = 24 } = {}) {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || reducedMotion()) return;
    const all = selector ? [...root.querySelectorAll(selector)] : [...root.children];
    const targets = all.slice(0, limit);
    if (!targets.length) return;
    const from = { opacity: 0, y, x, duration, ease, stagger, delay, clearProps: "opacity,transform" };
    if (scale != null) from.scale = scale;
    const tween = gsap.from(targets, from);
    return () => { tween.progress(1).kill(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

// Springy press feedback for every button on the page.
export function usePressMotion() {
  useEffect(() => {
    if (reducedMotion()) return;
    const find = (e) => {
      const b = e.target.closest?.("button, a[data-slot=button]");
      if (!b || b.disabled) return null;
      return b.dataset.press === "parent" ? b.parentElement : b;
    };
    let pressed = null;
    const down = (e) => {
      const el = find(e);
      if (!el) return;
      pressed = el;
      gsap.to(el, { scale: 0.95, duration: 0.12, ease: "power2.out", overwrite: "auto" });
    };
    const up = () => {
      if (!pressed) return;
      gsap.to(pressed, { scale: 1, duration: 0.7, ease: "elastic.out(1, 0.4)", overwrite: "auto", clearProps: "transform" });
      pressed = null;
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", up);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
    };
  }, []);
}
