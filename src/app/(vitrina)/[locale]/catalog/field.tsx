import type { ReactNode } from "react";

/**
 * Un câmp de ales: eticheta sus, alegerea sub ea. Lista e cea adevărată, a telefonului sau a
 * browserului, iar tot dreptunghiul se apasă.
 */
export function Field({
  label,
  value,
  onChange,
  disabled = false,
  lit = false,
  className = "",
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Completat din altă parte a paginii: se aprinde o clipă, ca să se vadă legătura. */
  lit?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`v-field ${className}`} data-lit={lit ? "" : undefined}>
      <span>{label}</span>
      <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </label>
  );
}
