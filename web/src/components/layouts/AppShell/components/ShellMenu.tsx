'use client';

import {
  type MouseEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/utils/cn';

interface IShellMenuProps {
  label: string;
  children: ReactNode;
}

/** Hides the bar's content behind a button on a narrow screen. */
export function ShellMenu({ label, children }: IShellMenuProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  const closeOnNavigation = (event: MouseEvent) => {
    if (event.target instanceof Element && event.target.closest('a')) {
      setOpen(false);
    }
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 items-center gap-2 -mr-2 rounded-md px-4 font-semibold transition-colors hover:bg-band lg:hidden"
      >
        <Icon name="menu" />
        {label}
      </button>
      <div
        id={panelId}
        onClick={closeOnNavigation}
        className={cn(
          'basis-full flex-col gap-6 pt-3 pb-2 lg:flex lg:min-w-0 lg:flex-1 lg:basis-0 lg:flex-row lg:items-center lg:justify-between lg:p-0',
          open ? 'flex' : 'hidden',
        )}
      >
        {children}
      </div>
    </>
  );
}
