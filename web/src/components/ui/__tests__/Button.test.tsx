import type { ComponentProps, SubmitEvent } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/ui/Button';

function renderInForm(props: ComponentProps<typeof Button>) {
  const onSubmit = vi.fn((event: SubmitEvent<HTMLFormElement>) =>
    event.preventDefault(),
  );
  render(
    <form onSubmit={onSubmit}>
      <Button {...props}>Publish</Button>
    </form>,
  );
  return onSubmit;
}

describe('Button', () => {
  it('calls onClick once per click', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Publish</Button>);

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does not submit its form by default', () => {
    const onSubmit = renderInForm({});

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits its form when the type is "submit"', () => {
    const onSubmit = renderInForm({ type: 'submit' });

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('passes native button props through', () => {
    render(
      <Button variant="danger" name="intent" value="block" disabled>
        Block
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Block' });
    expect(button).toHaveAttribute('name', 'intent');
    expect(button).toHaveAttribute('value', 'block');
    expect(button).toBeDisabled();
  });

  it('is neither busy nor disabled when nothing is pending', () => {
    render(<Button>Publish</Button>);

    const button = screen.getByRole('button', { name: 'Publish' });
    expect(button).toBeEnabled();
    expect(button).not.toHaveAttribute('aria-disabled', 'true');
    expect(button).not.toHaveAttribute('aria-busy', 'true');
  });
});

describe('Button while pending', () => {
  it('is announced as busy and disabled under the same name', () => {
    render(<Button pending>Publish</Button>);

    const button = screen.getByRole('button', { name: 'Publish' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
  });

  it('keeps the keyboard focus it had before', () => {
    const { rerender } = render(<Button>Publish</Button>);
    const button = screen.getByRole('button', { name: 'Publish' });
    button.focus();

    rerender(<Button pending>Publish</Button>);

    expect(button).toHaveFocus();
    expect(button).toBeEnabled();
  });

  it('ignores clicks', () => {
    const onClick = vi.fn();
    render(
      <Button pending onClick={onClick}>
        Publish
      </Button>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

    expect(onClick).not.toHaveBeenCalled();
  });

  it('does not submit its form', () => {
    const onSubmit = renderInForm({ type: 'submit', pending: true });

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });
});
