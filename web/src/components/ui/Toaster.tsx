"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "../icons";
import { cx } from "./cx";

type ToastKind = "success" | "error" | "info";
interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  detail?: string;
}

const ToastContext = createContext<(t: Omit<Toast, "id">) => void>(() => {});
export const useToast = () => useContext(ToastContext);

const STYLE: Record<ToastKind, { icon: "check" | "alert" | "info"; tile: string }> = {
  success: { icon: "check", tile: "bg-lime text-[#0b0b0b]" },
  error: { icon: "alert", tile: "bg-red/15 text-[#ff8a70] ring-1 ring-inset ring-red/30" },
  info: { icon: "info", tile: "bg-white/10 text-white" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((ts) => ts.filter((t) => t.id !== id)), []);
  const push = useCallback(
    (t: Omit<Toast, "id">) => {
      const id = nextId.current++;
      setToasts((ts) => [...ts.slice(-3), { ...t, id }]);
      window.setTimeout(() => dismiss(id), t.kind === "error" ? 8000 : 5000);
    },
    [dismiss],
  );
  const value = useMemo(() => push, [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[80] flex flex-col items-center gap-2 p-4 sm:items-end">
        {/* polite for confirmations, assertive for failures */}
        <div aria-live="polite" className="contents">
          {toasts.filter((t) => t.kind !== "error").map((t) => <ToastCard key={t.id} toast={t} onClose={dismiss} />)}
        </div>
        <div aria-live="assertive" className="contents">
          {toasts.filter((t) => t.kind === "error").map((t) => <ToastCard key={t.id} toast={t} onClose={dismiss} />)}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

function ToastCard({ toast, onClose }: { toast: Toast; onClose: (id: number) => void }) {
  const st = STYLE[toast.kind];
  return (
    <div
      role={toast.kind === "error" ? "alert" : "status"}
      className="pointer-events-auto flex w-full max-w-[380px] animate-rise items-start gap-3 rounded-[20px] bg-[#0d0e0c]/95 p-3.5 pr-2.5 shadow-[0_0_0_1px_rgba(255,255,255,.08),0_24px_60px_rgba(0,0,0,.55)] backdrop-blur-xl"
    >
      <span className={cx("grid size-9 shrink-0 place-items-center rounded-[12px]", st.tile)}>
        <Icon name={st.icon} className="size-[18px]" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-[13.5px] font-medium text-white">{toast.title}</p>
        {toast.detail && <p className="mt-0.5 text-[12.5px] leading-relaxed text-white/60">{toast.detail}</p>}
      </div>
      <button
        type="button"
        onClick={() => onClose(toast.id)}
        className="grid size-8 shrink-0 place-items-center rounded-[10px] text-white/50 transition hover:bg-white/10 hover:text-white"
        aria-label="Dismiss"
      >
        <Icon name="close" className="size-4" />
      </button>
    </div>
  );
}
