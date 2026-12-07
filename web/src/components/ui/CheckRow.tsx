import type { ReactNode } from "react";
import { Icon } from "../icons";
import { cx } from "./cx";

export type CheckStatus = "pass" | "fail" | "confirm" | "pending";

const STYLE: Record<CheckStatus, { icon: "check" | "close" | "alert" | "clock"; tile: string; label: string }> = {
  pass: { icon: "check", tile: "bg-lime text-[#0b0b0b]", label: "Pass" },
  fail: { icon: "close", tile: "bg-red/15 text-[#ff8a70] shadow-[inset_0_0_0_1px_rgba(255,59,31,.35)]", label: "Fail" },
  confirm: { icon: "alert", tile: "bg-yellow/14 text-yellow shadow-[inset_0_0_0_1px_rgba(248,211,91,.35)]", label: "Confirm" },
  pending: { icon: "clock", tile: "bg-white/[.06] text-white/50", label: "Pending" },
};

/** One pass/fail row in a verification checklist. */
export function CheckRow({ status, label, detail }: { status: CheckStatus; label: ReactNode; detail?: ReactNode }) {
  const st = STYLE[status];
  return (
    <li className="flex items-start gap-3.5 py-3">
      <span className={cx("grid size-7 shrink-0 place-items-center rounded-[10px]", st.tile)}>
        <Icon name={st.icon} className="size-3.5" strokeWidth={2.4} />
        <span className="sr-only">{st.label}</span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-medium text-white/90">{label}</p>
        {detail && <p className="mt-0.5 break-words text-[12.5px] leading-relaxed text-white/50">{detail}</p>}
      </div>
    </li>
  );
}
