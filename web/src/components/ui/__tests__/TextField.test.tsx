import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TextField } from '@/components/ui/TextField';

describe('TextField', () => {
  it('names the input with its label', () => {
    render(<TextField label="Email" />);

    expect(screen.getByRole('textbox', { name: 'Email' })).toBe(
      screen.getByLabelText('Email'),
    );
  });

  it('passes native input props through', () => {
    const onChange = vi.fn();
    render(
      <TextField
        label="Email"
        type="email"
        name="email"
        autoComplete="username"
        required
        defaultValue="admin@example.com"
        onChange={onChange}
      />,
    );

    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toHaveAttribute('type', 'email');
    expect(input).toHaveAttribute('name', 'email');
    expect(input).toHaveAttribute('autocomplete', 'username');
    expect(input).toBeRequired();
    expect(input).toHaveValue('admin@example.com');

    fireEvent.change(input, { target: { value: 'it@example.com' } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('describes the input with the hint', () => {
    render(<TextField label="Email" hint="Use your work address" />);

    const input = screen.getByLabelText('Email');
    expect(input).toHaveAccessibleDescription('Use your work address');
    expect(input).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('is neither invalid nor described without an error and a hint', () => {
    render(<TextField label="Email" />);

    const input = screen.getByLabelText('Email');
    expect(input).not.toHaveAttribute('aria-invalid', 'true');
    expect(input).not.toHaveAccessibleDescription();
  });

  it('marks the input invalid and describes it with the error', () => {
    render(<TextField label="Email" error="Enter an email" />);

    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Enter an email');
  });

  it('describes the input with both the hint and the error', () => {
    render(
      <TextField
        label="Email"
        hint="Use your work address"
        error="Enter an email"
      />,
    );

    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(/Use your work address/);
    expect(input).toHaveAccessibleDescription(/Enter an email/);
  });

  it('keeps the descriptions of two fields apart', () => {
    render(
      <>
        <TextField label="Email" hint="Use your work address" />
        <TextField label="Password" error="Enter a password" />
      </>,
    );

    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
      'Use your work address',
    );
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(
      'Enter a password',
    );
  });
});
