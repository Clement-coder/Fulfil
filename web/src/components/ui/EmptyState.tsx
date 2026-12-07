import type { ReactNode } from "react";
import type { IconName } from "../icons";
import { IconTile } from "./primitives";
import { cx } from "./cx";

export function EmptyState({
  icon,
  title,
  children,
  action,
  className,
}: {
  icon: IconName;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("flex flex-col items-center gap-4 rounded-[24px] border border-dashed border-white/12 px-6 py-12 text-center", className)}>
      <IconTile name={icon} className="size-12 rounded-[16px]" />
      <div className="max-w-[360px]">
        <p className="font-display text-[17px] font-normal tracking-[-0.02em] text-white">{title}</p>
        {children && <p className="mt-2 text-[13.5px] leading-relaxed text-white/55">{children}</p>}
      </div>
      {action}
    </div>
  );
}
