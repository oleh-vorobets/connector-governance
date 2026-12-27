import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SearchField } from '@/components/ui/SearchField';

describe('SearchField', () => {
  it('is a searchbox named by its label, not by its placeholder', () => {
    render(<SearchField label="Search connectors" placeholder="Slack" />);

    expect(
      screen.getByRole('searchbox', { name: 'Search connectors' }),
    ).toHaveAttribute('placeholder', 'Slack');
  });

  it('starts with the default value', () => {
    render(<SearchField label="Search connectors" defaultValue="figma" />);

    expect(screen.getByRole('searchbox')).toHaveValue('figma');
  });

  it('shows the given value and reports what the user types', () => {
    const typed: string[] = [];
    render(
      <SearchField
        label="Search connectors"
        value="fig"
        onChange={(event) => typed.push(event.target.value)}
      />,
    );
    const input = screen.getByRole('searchbox');
    expect(input).toHaveValue('fig');

    fireEvent.change(input, { target: { value: 'figma' } });

    expect(typed).toEqual(['figma']);
    expect(input).toHaveValue('fig');
  });

  it('passes other native input props through', () => {
    const onBlur = vi.fn();
    render(<SearchField label="Search connectors" name="q" onBlur={onBlur} />);
    const input = screen.getByRole('searchbox');

    fireEvent.blur(input);

    expect(input).toHaveAttribute('name', 'q');
    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});
