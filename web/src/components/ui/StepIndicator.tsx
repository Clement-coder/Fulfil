import { Fragment } from "react";
import { Icon } from "../icons";
import { cx } from "./cx";

/** Horizontal step tracker: done steps get a lime check, the current one glows. */
export function StepIndicator({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Progress">
      {steps.map((label, i) => {
        const done = i < current;
        const on = i === current;
        return (
          <Fragment key={label}>
            {i > 0 && (
              <li aria-hidden="true" className="relative h-[2px] min-w-6 flex-1 overflow-hidden rounded-full bg-white/10">
                <span
                  className="absolute inset-0 origin-left bg-gradient-to-r from-lime to-yellow transition-transform duration-700 ease-[var(--ease-soft)]"
                  style={{ transform: `scaleX(${done || on ? 1 : 0})` }}
                />
              </li>
            )}
            <li className="flex items-center gap-2.5" aria-current={on ? "step" : undefined}>
              <span
                className={cx(
                  "grid size-9 shrink-0 place-items-center rounded-[12px] font-mono text-[12px] transition-[background,color,box-shadow] duration-500",
                  done && "bg-lime text-[#0b0b0b]",
                  on && "bg-lime text-[#0b0b0b] shadow-[0_0_0_5px_rgba(207,255,138,.1),0_10px_26px_rgba(207,255,138,.25)]",
                  !done && !on && "bg-white/[.05] text-white/45 shadow-[inset_0_0_0_1px_rgba(255,255,255,.1)]",
                )}
              >
                {done ? <Icon name="check" className="size-4" strokeWidth={2.4} /> : String(i + 1).padStart(2, "0")}
              </span>
              <span className={cx("hidden text-[13px] sm:inline", on ? "text-white" : "text-white/50")}>{label}</span>
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}
