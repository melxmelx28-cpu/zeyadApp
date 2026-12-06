"use client";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

export interface Toast {
  id: number;
  message: string;
  kind: "ok" | "error" | "info";
}

interface ToastCtx {
  push: (message: string, kind?: Toast["kind"]) => void;
}

const Ctx = createContext<ToastCtx>({ push: () => {} });
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const push = useCallback((message: string, kind: Toast["kind"] = "ok") => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-3), { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);

  return (
    <Ctx.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed left-1/2 top-4 z-[120] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm shadow-xl backdrop-blur-md ${
              t.kind === "error"
                ? "border-red-400/30 bg-red-500/90 text-white"
                : t.kind === "info"
                  ? "border-white/15 bg-neutral-800/95 text-white"
                  : "border-emerald-400/30 bg-emerald-600/90 text-white"
            }`}
          >
            <span className="text-base leading-none">{t.kind === "error" ? "⚠" : t.kind === "info" ? "ℹ" : "✓"}</span>
            <span className="flex-1">{t.message}</span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
