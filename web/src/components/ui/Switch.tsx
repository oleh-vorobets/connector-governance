'use client';

import { cn } from '@/utils/cn';

interface ISwitchProps {
  /** What is switched, such as the connector's name. Not shown. */
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** The current state in words, shown next to the switch. */
  stateText: string;
  disabled?: boolean;
}

export function Switch({
  label,
  checked,
  onChange,
  stateText,
  disabled,
}: ISwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="group inline-flex min-h-8 items-center gap-2.5 rounded-md text-left disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span
        className={cn(
          'flex h-6 w-10.5 shrink-0 items-center rounded-full border-2 px-0.5 transition-colors',
          checked
            ? 'border-primary bg-primary group-enabled:group-hover:bg-primary-hover'
            : 'border-control bg-surface group-enabled:group-hover:border-ink',
        )}
      >
        <span
          className={cn(
            'size-4 rounded-full transition-[translate,background-color]',
            checked ? 'translate-x-4 bg-on-primary' : 'bg-control',
          )}
        />
      </span>
      <span
        aria-hidden="true"
        className={checked ? 'font-semibold text-primary' : 'text-muted'}
      >
        {stateText}
      </span>
    </button>
  );
}
