import type { ComponentProps, MouseEvent } from 'react';
import { cn } from '@/utils/cn';
import { Icon } from './Icon';

type TButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';

interface IButtonProps extends ComponentProps<'button'> {
  variant?: TButtonVariant;
  pending?: boolean;
}

const variants: Record<TButtonVariant, string> = {
  primary:
    'border-primary bg-primary text-on-primary hover:border-primary-hover hover:bg-primary-hover',
  secondary:
    'border-control bg-surface text-ink hover:border-ink hover:bg-band',
  /** For an action repeated in every row. */
  quiet:
    'border-transparent bg-transparent text-ink underline decoration-control underline-offset-4 hover:bg-band hover:decoration-ink',
  danger:
    'border-danger bg-danger text-on-primary hover:border-danger-hover hover:bg-danger-hover',
};

// A disabled button would lose keyboard focus, so a pending one only ignores clicks.
const ignoreClick = (event: MouseEvent) => event.preventDefault();

export function Button({
  variant = 'primary',
  pending = false,
  type = 'button',
  onClick,
  className,
  children,
  ...props
}: IButtonProps) {
  return (
    <button
      {...props}
      type={type}
      onClick={pending ? ignoreClick : onClick}
      aria-disabled={pending || undefined}
      aria-busy={pending || undefined}
      className={cn(
        'inline-flex min-h-10 items-center justify-center gap-2 rounded-md border px-4 font-semibold transition-colors active:translate-y-px',
        'disabled:cursor-not-allowed disabled:border-line disabled:bg-band disabled:text-muted',
        pending && 'cursor-progress',
        variants[variant],
        className,
      )}
    >
      {pending && <Icon name="pending" className="-ml-1 animate-spin" />}
      {children}
    </button>
  );
}
