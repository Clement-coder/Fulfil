"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "./primitives";
import { IconTile } from "./primitives";
import type { IconName } from "../icons";

/**
 * Modal confirmation built on the native <dialog> (focus trap, Escape and
 * inert background for free).
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "default",
  icon = "alert",
  loading,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  icon?: IconName;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        if (loading) e.preventDefault();
      }}
      className="m-auto w-[min(440px,calc(100%-32px))] rounded-[28px] bg-[#0d0e0c] p-0 text-white shadow-[0_0_0_1px_rgba(255,255,255,.08),0_40px_100px_rgba(0,0,0,.7)] backdrop:bg-black/70 backdrop:backdrop-blur-sm open:animate-rise"
    >
      <div className="flex flex-col gap-5 p-6">
        <IconTile name={icon} tone={tone === "danger" ? "muted" : "lime"} />
        <div>
          <h2 className="font-display text-[19px] font-normal tracking-[-0.03em]">{title}</h2>
          {children && <div className="mt-2 text-[13.5px] leading-relaxed text-white/60">{children}</div>}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={onConfirm} loading={loading} icon={tone === "danger" ? undefined : "arrowRight"}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
