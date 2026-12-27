import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Switch } from '@/components/ui/Switch';

function renderSwitch(props: { checked: boolean; disabled?: boolean }) {
  const onChange = vi.fn<(checked: boolean) => void>();
  render(
    <Switch
      label="Slack"
      stateText={props.checked ? 'Approved' : 'Blocked'}
      onChange={onChange}
      {...props}
    />,
  );
  return onChange;
}

describe('Switch', () => {
  it.each([
    { checked: true, stateText: 'Approved' },
    { checked: false, stateText: 'Blocked' },
  ])(
    'shows "$stateText" next to a switch named only by its label',
    ({ checked, stateText }) => {
      renderSwitch({ checked });

      expect(screen.getByText(stateText)).toBeVisible();
      expect(screen.getByRole('switch')).toHaveAccessibleName('Slack');
    },
  );

  it('is on when checked', () => {
    renderSwitch({ checked: true });

    expect(screen.getByRole('switch')).toBeChecked();
  });

  it('is off when not checked', () => {
    renderSwitch({ checked: false });

    expect(screen.getByRole('switch')).not.toBeChecked();
  });

  it('asks to turn on when it is off, and stays off until told', () => {
    const onChange = renderSwitch({ checked: false });

    fireEvent.click(screen.getByRole('switch'));

    expect(onChange.mock.calls).toEqual([[true]]);
    expect(screen.getByRole('switch')).not.toBeChecked();
  });

  it('asks to turn off when it is on, and stays on until told', () => {
    const onChange = renderSwitch({ checked: true });

    fireEvent.click(screen.getByRole('switch'));

    expect(onChange.mock.calls).toEqual([[false]]);
    expect(screen.getByRole('switch')).toBeChecked();
  });

  it('ignores clicks when disabled', () => {
    const onChange = renderSwitch({ checked: true, disabled: true });

    fireEvent.click(screen.getByRole('switch'));

    expect(screen.getByRole('switch')).toBeDisabled();
    expect(onChange).not.toHaveBeenCalled();
  });
});
