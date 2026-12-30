import React, { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "../../lib/format";

export function Card({ className, ...props }) {
  return (
    <div
      className={cn(
        "glass-surface rounded-[22px] p-5 transition-colors duration-150",
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }) {
  return (
    <div
      className={cn("mb-4 flex items-start justify-between gap-3", className)}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }) {
  return (
    <h2
      className={cn("text-sm font-semibold tracking-tight text-foreground", className)}
      {...props}
    />
  );
}

const BUTTON_VARIANTS = {
  primary:
    "bg-brand-primary text-brand-primary-foreground hover:bg-brand-primary-hover shadow-sm",
  secondary:
    "border border-border bg-surface-elevated text-foreground hover:bg-surface",
  outline:
    "border border-border bg-transparent text-foreground hover:bg-surface-elevated/70",
  ghost:
    "bg-transparent text-muted-foreground hover:bg-surface-elevated/70 hover:text-foreground",
  danger:
    "border border-red-500/40 bg-red-500/15 text-red-500 hover:bg-red-500/25 dark:text-red-300",
  whatsapp:
    "border border-emerald-500/45 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300",
};

const BUTTON_SIZES = {
  sm: "h-9 px-3 text-xs rounded-xl gap-1.5",
  md: "h-10 px-4 text-sm rounded-xl gap-2",
  lg: "h-11 px-5 text-sm rounded-xl gap-2",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center font-semibold transition-colors duration-150 disabled:opacity-45 disabled:pointer-events-none cursor-pointer select-none",
        BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary,
        BUTTON_SIZES[size] || BUTTON_SIZES.md,
        className
      )}
      {...props}
    />
  );
}

export function Input({
  label,
  error,
  className,
  wrapperClassName,
  id,
  ...props
}) {
  const inputId = id || props.name;
  return (
    <div className={cn("space-y-1.5", wrapperClassName)}>
      {label ? (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold text-foreground"
        >
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        className={cn(
          "h-10 w-full rounded-xl border border-border bg-background/70 px-3.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-brand-accent focus:outline-none focus:ring-2 focus:ring-brand-accent/20",
          error && "border-red-500 focus:border-red-500 focus:ring-red-500/20",
          className
        )}
        {...props}
      />
      {error ? <p className="text-xs font-medium text-danger">{error}</p> : null}
    </div>
  );
}

const BADGE_TONES = {
  neutral: "border-border bg-surface-elevated/70 text-foreground",
  accent: "border-brand-accent/40 bg-brand-accent-soft text-brand-accent",
  success: "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  warning: "border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300",
  danger: "border-red-500/35 bg-red-500/15 text-red-700 dark:text-red-300",
};

export function Badge({ tone = "neutral", className, ...props }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
        BADGE_TONES[tone] || BADGE_TONES.neutral,
        className
      )}
      {...props}
    />
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  className,
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={onClose}
      />
      <div
        className={cn(
          "relative z-10 my-auto max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-[24px] border border-border bg-surface p-5 sm:p-6 shadow-2xl",
          className
        )}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold tracking-tight text-foreground">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-full p-1.5 text-muted-foreground hover:bg-surface-elevated hover:text-foreground cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
