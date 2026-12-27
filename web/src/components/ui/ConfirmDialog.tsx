'use client';

import {
  type ReactNode,
  type SyntheticEvent,
  useId,
  useLayoutEffect,
  useRef,
} from 'react';
import { Button } from './Button';

interface IConfirmDialogProps {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  pending?: boolean;
  variant?: 'primary' | 'danger';
}

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  pending = false,
  variant = 'primary',
}: IConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // Before other effects: while it is open, nothing outside can take the focus.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const handleEscape = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!pending) onCancel();
  };

  // Chrome closes the dialog on a second Escape even when the first was prevented.
  const handleClose = () => {
    if (!open) return;
    if (pending) dialogRef.current?.showModal();
    else onCancel();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={handleEscape}
      onClose={handleClose}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg bg-surface text-ink opacity-0 shadow-float transition-[opacity,translate] backdrop:bg-ink/50 open:opacity-100 starting:open:translate-y-3 starting:open:opacity-0"
    >
      <h2
        id={titleId}
        className="px-6 pt-6 text-xl font-semibold tracking-tight"
      >
        {title}
      </h2>
      <div className="px-6 pt-3 pb-6">{children}</div>
      <div className="flex flex-wrap justify-end gap-3 border-t border-line px-6 py-4 max-sm:*:w-full">
        <Button variant="secondary" disabled={pending} onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button variant={variant} pending={pending} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
