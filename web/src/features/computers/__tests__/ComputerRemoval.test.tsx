import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { pressEscape, stubDialog } from '@/components/ui/__tests__/stubDialog';
import {
  ComputerRemoval,
  RemoveButton,
} from '@/features/computers/RemoveComputer';
import { removeComputer } from '@/features/computers/RemoveComputer/actions';
import en from '@/i18n/messages/en.json';

vi.mock('@/features/computers/RemoveComputer/actions', () => ({
  removeComputer: vi.fn(),
}));

const laptop = {
  id: '3f2b8c1e-5d47-4a90-9c36-7e1f0b2d4a68',
  name: 'TRN-LT-0142',
};
const desktop = {
  id: '9a6d0e57-1c84-4f2b-8b13-2d5e7c9f0a31',
  name: 'TRN-PC-0007',
};

const list = (computers: (typeof laptop)[]) => (
  <NextIntlClientProvider locale="en" messages={en}>
    <ComputerRemoval>
      <ul>
        {computers.map(({ id, name }) => (
          <li key={id}>
            <RemoveButton id={id} name={name} />
          </li>
        ))}
      </ul>
    </ComputerRemoval>
  </NextIntlClientProvider>
);

const removeButton = ({ name }: typeof laptop) =>
  screen.getByRole('button', { name: `Remove ${name}` });
const confirmButton = () =>
  screen.getByRole('button', { name: 'Remove computer' });
const dialogFor = ({ name }: typeof laptop) =>
  screen.getByRole<HTMLDialogElement>('dialog', { name: `Remove ${name}?` });

const cancel = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
const sentIds = () => vi.mocked(removeComputer).mock.calls;

const expectDialogClosed = () =>
  waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

async function confirmAndFail() {
  vi.mocked(removeComputer).mockResolvedValueOnce('unavailable');
  fireEvent.click(confirmButton());
  return screen.findByRole('alert');
}

beforeAll(stubDialog);

beforeEach(() => {
  vi.mocked(removeComputer).mockReset().mockResolvedValue('removed');
});

describe('RemoveButton', () => {
  it('shows "Remove" and names its computer to assistive technology', () => {
    render(list([laptop]));

    expect(removeButton(laptop)).toContainElement(screen.getByText('Remove'));
  });

  it('asks first, and warns that a running agent brings the computer back', () => {
    render(list([laptop, desktop]));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(removeButton(laptop));

    expect(dialogFor(laptop)).toBeVisible();
    expect(dialogFor(laptop)).toHaveTextContent(
      'If the agent is still running, the computer enrolls again and comes back by itself.',
    );
    expect(removeComputer).not.toHaveBeenCalled();
  });

  it.each([
    { way: 'Cancel', leave: cancel },
    { way: 'Escape', leave: () => pressEscape(dialogFor(laptop)) },
  ])('removes nothing when the user leaves with $way', async ({ leave }) => {
    render(list([laptop]));
    fireEvent.click(removeButton(laptop));

    leave();

    await expectDialogClosed();
    expect(removeComputer).not.toHaveBeenCalled();
  });
});

describe('ComputerRemoval after confirming', () => {
  it('removes the computer, closes the dialog, and moves focus to the message', async () => {
    const { rerender } = render(list([laptop, desktop]));
    fireEvent.click(removeButton(laptop));

    fireEvent.click(confirmButton());

    await expectDialogClosed();
    expect(sentIds()).toEqual([[laptop.id]]);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('TRN-LT-0142 was removed.');
    await waitFor(() => expect(status).toHaveFocus());

    rerender(list([desktop]));
    expect(screen.getByRole('status')).toHaveFocus();
  });

  it('is busy and ignores a second click while the removal is running', async () => {
    let finish: (result: 'removed') => void = () => {};
    vi.mocked(removeComputer).mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    render(list([laptop]));
    fireEvent.click(removeButton(laptop));
    const confirm = confirmButton();

    fireEvent.click(confirm);
    await waitFor(() => expect(confirm).toHaveAttribute('aria-busy', 'true'));
    fireEvent.click(confirm);
    finish('removed');

    await expectDialogClosed();
    expect(removeComputer).toHaveBeenCalledTimes(1);
  });

  it('clears the message when the next dialog opens', async () => {
    render(list([laptop, desktop]));
    fireEvent.click(removeButton(laptop));
    fireEvent.click(confirmButton());
    await screen.findByText('TRN-LT-0142 was removed.');

    fireEvent.click(removeButton(desktop));

    expect(dialogFor(desktop)).toBeVisible();
    expect(
      screen.queryByText('TRN-LT-0142 was removed.'),
    ).not.toBeInTheDocument();
  });
});

describe('ComputerRemoval when the service is unavailable', () => {
  it('keeps the dialog open with the error, and a second attempt can succeed', async () => {
    render(list([laptop]));
    fireEvent.click(removeButton(laptop));

    const alert = await confirmAndFail();

    expect(alert).toHaveTextContent(
      'The computer was not removed because the service does not respond. Try again in a few minutes.',
    );
    expect(dialogFor(laptop)).toContainElement(alert);
    expect(screen.queryByText(/was removed\.$/)).not.toBeInTheDocument();

    fireEvent.click(confirmButton());

    await expectDialogClosed();
    expect(sentIds()).toEqual([[laptop.id], [laptop.id]]);
    expect(screen.getByRole('status')).toHaveTextContent(
      'TRN-LT-0142 was removed.',
    );
  });

  it('starts without the old error for another computer', async () => {
    render(list([laptop, desktop]));
    fireEvent.click(removeButton(laptop));
    await confirmAndFail();
    cancel();
    await expectDialogClosed();

    fireEvent.click(removeButton(desktop));

    expect(dialogFor(desktop)).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.click(confirmButton());

    await expectDialogClosed();
    expect(sentIds()).toEqual([[laptop.id], [desktop.id]]);
    expect(screen.getByRole('status')).toHaveTextContent(
      'TRN-PC-0007 was removed.',
    );
  });
});
