import { createEvent, fireEvent } from '@testing-library/react';

// jsdom has the dialog element but neither showModal nor close, and it does not
// make the page behind a modal dialog inert.
export function stubDialog() {
  const modals = new Set<HTMLDialogElement>();
  // eslint-disable-next-line @typescript-eslint/unbound-method -- only used with focus.call
  const focus = HTMLElement.prototype.focus;

  // A dialog that a finished test removed from the page blocks nothing.
  const topModal = () =>
    [...modals].filter(({ isConnected }) => isConnected).at(-1);

  Object.assign(HTMLElement.prototype, {
    focus(this: HTMLElement, options?: FocusOptions) {
      const modal = topModal();
      if (!modal || modal.contains(this)) focus.call(this, options);
    },
  });

  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      if (this.open && modals.has(this)) return;
      if (this.open || !this.isConnected) {
        throw new DOMException('Cannot show the dialog', 'InvalidStateError');
      }
      modals.add(this);
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      if (!this.open) return;
      modals.delete(this);
      this.open = false;
      queueMicrotask(() => this.dispatchEvent(new Event('close')));
    },
  });
}

/** Does what a browser does on Escape: asks with `cancel`, then closes. */
export function pressEscape(dialog: HTMLDialogElement) {
  const cancel = createEvent('cancel', dialog, { cancelable: true });
  fireEvent(dialog, cancel);
  if (!cancel.defaultPrevented) dialog.close();
}
