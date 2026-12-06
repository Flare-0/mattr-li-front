import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState } from "react";
import { Check, CircleAlert } from "lucide-react";
import { gsap, reducedMotion } from "@/lib/motion";

const ToastContext = createContext(() => {});

function ToastItem({ toast }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (reducedMotion()) return;
    const el = ref.current;
    const tl = gsap.timeline();
    tl.from(el, { y: 28, scale: 0.6, opacity: 0, duration: 0.6, ease: "back.out(2.2)" })
      .from(el.querySelector("svg"), { scale: 0, rotate: -90, duration: 0.5, ease: "back.out(3)" }, 0.12);
    return () => { tl.progress(1).kill(); };
  }, []);
  return (
    <div
      ref={ref}
      className="flex max-w-full items-center gap-2 rounded-full bg-foreground py-2 pr-4 pl-3 text-sm font-medium text-background shadow-lg shadow-black/30"
    >
      {toast.type === "error" ? (
        <CircleAlert className="size-4 shrink-0 text-destructive" />
      ) : (
        <Check className="size-4 shrink-0" />
      )}
      <span className="truncate">{toast.message}</span>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);

  const toast = useCallback((message, type = "success") => {
    const id = ++nextId.current;
    setToasts((t) => [...t.slice(-2), { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), type === "error" ? 4500 : 2400);
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-5 z-[100] flex flex-col items-center gap-2 px-4"
      >
        {toasts.map((t) => <ToastItem key={t.id} toast={t} />)}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

export function useCopy() {
  const toast = useToast();
  return useCallback(
    async (text, label = "Copied to clipboard") => {
      try {
        await navigator.clipboard.writeText(text);
        toast(label);
        return true;
      } catch {
        toast("Couldn't copy to clipboard", "error");
        return false;
      }
    },
    [toast]
  );
}
