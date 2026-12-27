'use client';

import { useId } from 'react';
import { cn } from '@/utils/cn';

interface IFilterGroupProps<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function FilterGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: IFilterGroupProps<T>) {
  const name = useId();

  return (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className={cn(
            'inline-flex min-h-10 cursor-pointer items-center rounded-md border px-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary',
            option.value === value
              ? 'border-primary bg-primary-tint font-semibold text-primary'
              : 'border-line bg-surface hover:border-control',
          )}
        >
          <input
            type="radio"
            name={name}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            className="sr-only"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
