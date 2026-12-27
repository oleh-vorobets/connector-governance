import { type ComponentProps, useId } from 'react';
import { cn } from '@/utils/cn';
import { Icon } from './Icon';

interface ITextFieldProps extends ComponentProps<'input'> {
  label: string;
  error?: string;
  hint?: string;
}

export function TextField({
  label,
  error,
  hint,
  className,
  ...props
}: ITextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const descriptions = [hint && hintId, error && errorId].filter(Boolean);

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
      <input
        {...props}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={descriptions.join(' ') || undefined}
        className={cn(
          'min-h-11 w-full rounded-md border bg-surface px-3 transition-colors placeholder:text-muted disabled:bg-band disabled:text-muted',
          error
            ? 'border-danger ring-1 ring-danger'
            : 'border-control hover:border-ink',
        )}
      />
      {error && (
        <p
          id={errorId}
          className="flex items-start gap-1.5 text-sm text-danger"
        >
          <Icon name="failed" className="mt-px size-4.5" />
          {error}
        </p>
      )}
    </div>
  );
}
