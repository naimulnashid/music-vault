import { motion } from "motion/react";
import { useId } from "react";

/** Single-choice pill row (sort orders, ranges, filters). */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
}) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-2">
      {label && <span className="text-caption font-semibold text-text-faint mr-1">{label}</span>}
      {options.map((o) => {
        const active = o.key === value;
        return (
          <button
            key={o.key}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.key)}
            className={`relative h-8 px-3.5 rounded-full border text-small font-medium whitespace-nowrap transition-colors ${
              active ? "border-accent-fill text-on-accent" : "bg-chip border-border-strong text-text-dim hover:text-text hover:border-border-input hover:bg-hover-fill"
            }`}
          >
            {active && (
              <motion.span
                layoutId={`chip-${id}`}
                className="absolute -inset-px rounded-full bg-accent-fill"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
