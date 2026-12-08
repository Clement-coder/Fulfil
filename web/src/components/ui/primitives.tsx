"use client";

import Link from "next/link";
import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { Icon, type IconName } from "../icons";
import { cx } from "./cx";
import sk from "./skeleton.module.css";

/* ================================================================
   Buttons: same shapes as the landing page's CTAs
   ================================================================ */

type Variant = "primary" | "secondary" | "dark" | "danger" | "ghost";
type Size = "sm" | "md" | "lg";

const SIZE: Record<Size, string> = {
  sm: "h-9 rounded-[12px] px-3 text-[12.5px] gap-2",
  md: "h-11 rounded-[15px] px-[18px] text-[13.5px] gap-2.5",
  lg: "h-[54px] rounded-[18px] px-[22px] text-[15px] gap-3",
};
const CHIP: Record<Size, string> = {
  sm: "size-7 rounded-[9px]",
  md: "size-8 rounded-[11px]",
  lg: "size-10 rounded-[13px]",
};
const CHIP_PAD: Record<Size, string> = { sm: "pr-1", md: "pr-1.5", lg: "pr-[7px]" };

const VARIANT: Record<Variant, string> = {
  primary:
    "bg-lime text-[#0b0b0b] font-semibold shadow-[0_0_0_1px_rgba(207,255,138,.45),0_8px_24px_rgba(207,255,138,.16)] hover:bg-[#d9ff9f] hover:shadow-[0_0_0_1px_rgba(207,255,138,.65),0_12px_30px_rgba(207,255,138,.26)]",
  secondary:
    "text-white/85 ring-1 ring-inset ring-white/12 hover:bg-white/[.07] hover:text-white hover:ring-white/20 font-medium",
  dark: "bg-[#0b0b0b] text-white font-medium hover:bg-[#1a1b19]",
  danger: "text-[#ff8a70] ring-1 ring-inset ring-red/35 hover:bg-red/10 font-medium",
  ghost: "text-white/70 hover:bg-white/[.07] hover:text-white font-medium",
};

export function buttonClass({
  variant = "primary",
  size = "md",
  block = false,
  chip = false,
}: { variant?: Variant; size?: Size; block?: boolean; chip?: boolean } = {}) {
  return cx(
    "group/btn relative inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap transition-[background,color,box-shadow,opacity,transform] duration-300 ease-[var(--ease-soft)] active:scale-[.97]",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime",
    "disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:opacity-40",
    SIZE[size],
    VARIANT[variant],
    chip && cx(CHIP_PAD[size], "justify-between"),
    block && "w-full",
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cx("animate-spin", className ?? "size-4")} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  /** Primary buttons put it in a dark chip on the right; others show it before the label. */
  icon?: IconName;
  loading?: boolean;
}

function ButtonInner({ variant = "primary", size = "md", icon, loading, children }: Pick<ButtonProps, "variant" | "size" | "icon" | "loading" | "children">) {
  const chip = variant === "primary" && (icon || loading);
  if (chip) {
    return (
      <>
        <span>{children}</span>
        <span className={cx("grid place-items-center bg-[#0b0b0b] text-lime", CHIP[size])}>
          {loading ? (
            <Spinner className="size-[15px]" />
          ) : (
            <Icon name={icon!} strokeWidth={2} className="size-[15px] transition-transform duration-300 ease-[var(--ease-soft)] group-hover/btn:translate-x-0.5" />
          )}
        </span>
      </>
    );
  }
  return (
    <>
      {loading ? <Spinner /> : icon ? <Icon name={icon} className="size-4" /> : null}
      {children}
    </>
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", block, icon, loading, className, disabled, children, type = "button", ...rest },
  ref,
) {
  const chip = variant === "primary" && !!(icon || loading);
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(buttonClass({ variant, size, block, chip }), className)}
      {...rest}
    >
      <ButtonInner variant={variant} size={size} icon={icon} loading={loading}>
        {children}
      </ButtonInner>
    </button>
  );
});

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  icon,
  block,
  className,
  children,
  external,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  icon?: IconName;
  block?: boolean;
  className?: string;
  children: ReactNode;
  external?: boolean;
}) {
  const cls = cx(buttonClass({ variant, size, block, chip: variant === "primary" && !!icon }), className);
  const inner = (
    <ButtonInner variant={variant} size={size} icon={icon}>
      {children}
    </ButtonInner>
  );
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      {inner}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  );
}

/* ================================================================
   Surfaces and headings
   ================================================================ */

const cardBase =
  "rounded-[26px] bg-[linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.015))] shadow-[inset_0_0_0_1px_rgba(255,255,255,.07)]";

/** Sets --mx/--my on the element so a radial "spotlight" can follow the cursor (same effect as the landing bento). */
export const trackSpotlight = (e: React.PointerEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
};

/** Spotlight layer: place inside a `relative overflow-hidden group` element that uses trackSpotlight. */
export function Spotlight({ color = "rgba(207,255,138,.10)" }: { color?: string }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-500 group-hover:opacity-100"
      style={{ background: `radial-gradient(420px circle at var(--mx, 50%) var(--my, 50%), ${color}, transparent 60%)` }}
    />
  );
}

export function Card({
  className,
  children,
  as: Tag = "div",
  interactive = false,
}: {
  className?: string;
  children: ReactNode;
  as?: "div" | "section" | "article";
  /** Lifts slightly and shows a cursor spotlight on hover. */
  interactive?: boolean;
}) {
  if (!interactive) return <Tag className={cx(cardBase, className)}>{children}</Tag>;
  return (
    <Tag
      onPointerMove={trackSpotlight}
      className={cx(
        cardBase,
        "group relative overflow-hidden transition-[translate,box-shadow] duration-500 ease-[var(--ease-soft)] hover:-translate-y-0.5 hover:shadow-[inset_0_0_0_1px_rgba(207,255,138,.22),0_24px_50px_-24px_rgba(0,0,0,.7)]",
        className,
      )}
    >
      <Spotlight />
      {children}
    </Tag>
  );
}

export function CardHeader({ title, kicker, action, className }: { title: ReactNode; kicker?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx("flex flex-wrap items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        {kicker && <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-white/45">{kicker}</p>}
        <h2 className="font-display text-[19px] font-normal tracking-[-0.03em] text-white">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function Kicker({ n, children, className }: { n?: string; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.16em] text-white/55", className)}>
      {n && <span className="text-lime">{n}</span>}
      {n && <span className="h-px w-7 bg-current opacity-50" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function PageHeader({
  kicker,
  title,
  lede,
  actions,
}: {
  /** Kept for call-site compatibility; the app header no longer shows section numbers. */
  n?: string;
  kicker: string;
  title: ReactNode;
  lede?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex animate-rise flex-wrap items-end justify-between gap-5">
      <div className="min-w-0 max-w-[680px]">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-lime/80">{kicker}</p>
        <h1 className="mt-2 font-display text-[clamp(24px,2.4vw,30px)] font-normal leading-[1.15] tracking-[-0.03em] text-white">{title}</h1>
        {lede && <p className="mt-2 text-[14px] leading-[1.6] text-white/55">{lede}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function IconTile({ name, tone = "lime", className }: { name: IconName; tone?: "lime" | "dark" | "solid" | "muted"; className?: string }) {
  const tones = {
    lime: "text-lime bg-[linear-gradient(145deg,rgba(207,255,138,.16),rgba(207,255,138,.03))] shadow-[inset_0_0_0_1px_rgba(207,255,138,.18)]",
    dark: "bg-[#0b0b0b] text-lime",
    solid: "bg-lime text-[#0b0b0b]",
    muted: "bg-white/[.06] text-white/80 shadow-[inset_0_0_0_1px_rgba(255,255,255,.1)]",
  } as const;
  return (
    <span className={cx("grid size-[42px] shrink-0 place-items-center rounded-[14px]", tones[tone], className)}>
      <Icon name={name} className="size-5" />
    </span>
  );
}

export function StatTile({
  label,
  value,
  hint,
  icon,
  tone,
  loading,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: IconName;
  tone?: "warn" | "default";
  loading?: boolean;
}) {
  return (
    <Card className="flex flex-col gap-5 p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/45">{label}</span>
        {icon && <IconTile name={icon} tone={tone === "warn" ? "muted" : "lime"} className="size-9 rounded-[12px]" />}
      </div>
      <div>
        {loading ? (
          <Skeleton className="h-8 w-32" />
        ) : (
          <p className="font-display text-[clamp(20px,2vw,26px)] font-normal tracking-[-0.03em] text-white">{value}</p>
        )}
        {hint && <div className={cx("mt-1.5 text-[12.5px]", tone === "warn" ? "text-yellow" : "text-white/50")}>{hint}</div>}
      </div>
    </Card>
  );
}

/**
 * Loading placeholder with the shared page-wide shimmer. Shapes come from the
 * className (size + rounded-*); blocks without a radius get a soft 10px corner.
 */
export function Skeleton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <span aria-hidden="true" style={style} className={cx(sk.block, !className?.includes("inline") && "block", !className?.includes("rounded") && "rounded-[10px]", className)} />;
}

export function Banner({
  tone = "info",
  icon,
  title,
  children,
  action,
}: {
  tone?: "info" | "warn" | "danger" | "success";
  icon?: IconName;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const tones = {
    info: "bg-white/[.04] shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] [--tile:rgba(255,255,255,.08)] [--ic:#fff]",
    warn: "bg-yellow/[.07] shadow-[inset_0_0_0_1px_rgba(248,211,91,.28)] [--tile:rgba(248,211,91,.16)] [--ic:#f8d35b]",
    danger: "bg-red/[.08] shadow-[inset_0_0_0_1px_rgba(255,59,31,.32)] [--tile:rgba(255,59,31,.16)] [--ic:#ff8a70]",
    success: "bg-lime/[.07] shadow-[inset_0_0_0_1px_rgba(207,255,138,.28)] [--tile:rgba(207,255,138,.16)] [--ic:#cfff8a]",
  } as const;
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cx("flex flex-wrap items-center gap-4 rounded-[22px] p-4", tones[tone])}>
      <span className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-[var(--tile)] text-[var(--ic)]">
        <Icon name={icon ?? (tone === "success" ? "check" : tone === "info" ? "info" : "alert")} className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium text-white">{title}</p>
        {children && <div className="mt-0.5 text-[13px] leading-relaxed text-white/65">{children}</div>}
      </div>
      {action}
    </div>
  );
}

/* ================================================================
   Form controls
   ================================================================ */

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  aside,
  className,
}: {
  label: ReactNode;
  htmlFor: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("flex flex-col gap-2", className)}>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={htmlFor} className="text-[13px] font-medium text-white/85">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="flex items-center gap-1.5 text-[12.5px] text-[#ff8a70]">
          <Icon name="alert" className="size-3.5 shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="text-[12.5px] leading-relaxed text-white/45">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const control =
  "w-full rounded-[15px] bg-white/[.04] text-[14px] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,.1)] outline-none transition-[box-shadow,background] duration-200 placeholder:text-white/30 hover:bg-white/[.055] focus:bg-white/[.06] focus:shadow-[inset_0_0_0_1.5px_rgba(207,255,138,.7),0_0_0_4px_rgba(207,255,138,.08)] aria-[invalid=true]:shadow-[inset_0_0_0_1.5px_rgba(255,59,31,.6)] disabled:cursor-not-allowed disabled:opacity-50";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cx(control, "h-12 px-4", className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cx(control, "min-h-[180px] resize-y px-4 py-3 font-mono text-[12.5px] leading-[1.7]", className)} {...rest} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <div className="relative">
      <select ref={ref} className={cx(control, "h-12 appearance-none pl-4 pr-10 [&>option]:bg-[#111] [&>option]:text-white", className)} {...rest}>
        {children}
      </select>
      <Icon name="chevronDown" className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-white/50" strokeWidth={2} />
    </div>
  );
});

export const Checkbox = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; description?: ReactNode }>(
  function Checkbox({ label, description, className, id, ...rest }, ref) {
    return (
      <label htmlFor={id} className={cx("group flex cursor-pointer items-start gap-3 rounded-[18px] p-3.5 transition hover:bg-white/[.03]", className)}>
        <span className="relative mt-0.5 grid size-5 shrink-0 place-items-center">
          <input
            ref={ref}
            id={id}
            type="checkbox"
            className="peer size-5 cursor-pointer appearance-none rounded-[6px] bg-white/[.05] shadow-[inset_0_0_0_1.5px_rgba(255,255,255,.2)] transition checked:bg-lime checked:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
            {...rest}
          />
          <Icon name="check" strokeWidth={2.6} className="pointer-events-none absolute size-3.5 text-[#0b0b0b] opacity-0 peer-checked:opacity-100" />
        </span>
        <span className="text-[13.5px] leading-snug text-white/85">
          {label}
          {description && <span className="mt-1 block text-[12.5px] text-white/45">{description}</span>}
        </span>
      </label>
    );
  },
);

/**
 * Segmented control (role switch, presets, filters). The lime indicator slides to the
 * selected option, like the landing page header's highlight.
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  role = "radiogroup",
  size = "md",
}: {
  value: T | null;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; disabled?: boolean }[];
  label: string;
  role?: "radiogroup" | "tablist";
  size?: "sm" | "md";
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    const ind = pill.current;
    if (!el || !ind) return;
    const place = () => {
      const on = el.querySelector<HTMLElement>('[data-on="true"]');
      if (!on) {
        ind.style.opacity = "0";
        return;
      }
      ind.style.opacity = "1";
      ind.style.width = `${on.offsetWidth}px`;
      ind.style.height = `${on.offsetHeight}px`;
      ind.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
    };
    place();
    // enable the slide only after the first placement, so it doesn't fly in from the corner
    const id = requestAnimationFrame(() => setReady(true));
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(id);
      ro.disconnect();
    };
  }, [value, options.length]);

  const item = role === "tablist" ? "tab" : "radio";
  return (
    <div
      ref={wrap}
      role={role}
      aria-label={label}
      className={cx(
        "relative flex flex-wrap gap-1 rounded-[15px] bg-white/[.03] p-1 shadow-[inset_0_0_0_1px_rgba(255,255,255,.07)]",
        size === "sm" && "rounded-[13px]",
      )}
    >
      <span
        ref={pill}
        aria-hidden="true"
        className={cx(
          "pointer-events-none absolute left-0 top-0 rounded-[11px] bg-lime opacity-0 shadow-[0_6px_18px_rgba(207,255,138,.22)]",
          ready && "transition-[transform,width,height,opacity] duration-500 ease-[var(--ease-soft)]",
          size === "sm" && "rounded-[10px] bg-white/[.1] shadow-none",
        )}
      />
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role={item}
            aria-checked={item === "radio" ? on : undefined}
            aria-selected={item === "tab" ? on : undefined}
            data-on={on}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cx(
              "relative z-10 rounded-[11px] transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-35",
              size === "sm" ? "h-8 px-3 text-[12.5px]" : "h-9 px-3.5 text-[13px]",
              on
                ? size === "sm"
                  ? "text-white"
                  : "font-semibold text-[#0b0b0b]"
                : "text-white/60 hover:text-white",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** A keyboard key hint, e.g. <Kbd>⌘K</Kbd>. */
export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cx(
        "inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-[6px] bg-white/[.06] px-1.5 font-mono text-[10.5px] leading-none text-white/50 shadow-[inset_0_0_0_1px_rgba(255,255,255,.07)]",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
