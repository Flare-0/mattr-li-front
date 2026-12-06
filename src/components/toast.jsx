import { createContext, useCallback, useContext, useRef, useState } from "react";
import { Check, CircleAlert } from "lucide-react";

const ToastContext = createContext(() => {});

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
        {toasts.map((t) => (
          <div
            key={t.id}
            className="flex max-w-full items-center gap-2 rounded-full bg-foreground py-2 pr-4 pl-3 text-sm font-medium text-background shadow-lg shadow-black/30 animate-in fade-in slide-in-from-bottom-3 duration-200"
          >
            {t.type === "error" ? (
              <CircleAlert className="size-4 shrink-0 text-destructive" />
            ) : (
              <Check className="size-4 shrink-0" />
            )}
            <span className="truncate">{t.message}</span>
          </div>
        ))}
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
