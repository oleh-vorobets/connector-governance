import type { ComponentProps } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { pressEscape, stubDialog } from './stubDialog';

type TProps = Partial<ComponentProps<typeof ConfirmDialog>>;

function renderDialog(initial: TProps = {}) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  const dialog = (props: TProps) => (
    <ConfirmDialog
      open
      title="Block Slack?"
      confirmLabel="Block"
      cancelLabel="Keep"
      onConfirm={onConfirm}
      onCancel={onCancel}
      {...props}
    >
      <p>Employees lose access to Slack.</p>
    </ConfirmDialog>
  );
  const { rerender } = render(dialog(initial));
  return {
    onConfirm,
    onCancel,
    update: (props: TProps) => rerender(dialog(props)),
  };
}

const getDialog = () =>
  screen.getByRole<HTMLDialogElement>('dialog', { name: 'Block Slack?' });

beforeAll(stubDialog);

describe('ConfirmDialog', () => {
  it('is out of reach while closed', () => {
    renderDialog({ open: false });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows its content in a dialog named by the title when open', () => {
    renderDialog();

    expect(getDialog()).toContainElement(
      screen.getByText('Employees lose access to Slack.'),
    );
    expect(screen.getByText('Employees lose access to Slack.')).toBeVisible();
  });

  it('opens and closes when the parent changes "open"', () => {
    const { update } = renderDialog({ open: false });

    update({ open: true });
    expect(getDialog()).toBeVisible();

    update({ open: false });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('only confirms when the user clicks the confirm button', () => {
    const { onConfirm, onCancel } = renderDialog({ variant: 'danger' });

    fireEvent.click(screen.getByRole('button', { name: 'Block' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('only cancels when the user clicks the cancel button', () => {
    const { onConfirm, onCancel } = renderDialog();

    fireEvent.click(screen.getByRole('button', { name: 'Keep' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('cancels on Escape and stays open until the parent closes it', () => {
    const { onConfirm, onCancel, update } = renderDialog();

    pressEscape(getDialog());

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(getDialog()).toBeVisible();

    update({ open: false });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('ConfirmDialog while pending', () => {
  it('shows the confirm button as busy and does not confirm again', () => {
    const { onConfirm } = renderDialog({ pending: true });
    const confirm = screen.getByRole('button', { name: 'Block' });

    fireEvent.click(confirm);

    expect(confirm).toHaveAttribute('aria-busy', 'true');
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('does not cancel when the user clicks the cancel button', () => {
    const { onCancel } = renderDialog({ pending: true });

    fireEvent.click(screen.getByRole('button', { name: 'Keep' }));

    expect(onCancel).not.toHaveBeenCalled();
  });

  it('stays open and does not cancel on Escape', () => {
    const { onCancel } = renderDialog({ pending: true });

    pressEscape(getDialog());

    expect(onCancel).not.toHaveBeenCalled();
    expect(getDialog()).toBeVisible();
  });
});
