import type { CSSProperties } from "react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** Inline style that also accepts CSS custom properties (e.g. `--d`). */
export const vars = (v: Record<string, string | number>) => v as CSSProperties;
