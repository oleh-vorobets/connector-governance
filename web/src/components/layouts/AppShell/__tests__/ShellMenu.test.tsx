import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ShellMenu } from '@/components/layouts/AppShell/components/ShellMenu';

function renderMenu() {
  render(
    <ShellMenu label="Menu">
      <p>Signed in as admin</p>
      <a href="#computers">
        <span>Computers</span>
      </a>
    </ShellMenu>,
  );
  return screen.getByRole('button', { name: 'Menu' });
}

function renderOpenMenu() {
  const button = renderMenu();
  fireEvent.click(button);
  expect(button).toHaveAttribute('aria-expanded', 'true');
  return button;
}

describe('ShellMenu', () => {
  it('starts closed, with a button that controls the content', () => {
    const button = renderMenu();

    expect(button).toHaveAttribute('aria-expanded', 'false');
    const content = document.getElementById(
      button.getAttribute('aria-controls') ?? '',
    );
    expect(content).toContainElement(screen.getByText('Signed in as admin'));
    expect(content).toContainElement(screen.getByText('Computers'));
  });

  it('opens and closes with the button', () => {
    const button = renderMenu();

    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes on Escape and moves focus back to the button', () => {
    const button = renderOpenMenu();
    const link = screen.getByRole('link', { name: 'Computers' });
    link.focus();

    fireEvent.keyDown(link, { key: 'Escape', code: 'Escape' });

    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('stays open on other keys', () => {
    const button = renderOpenMenu();

    fireEvent.keyDown(screen.getByRole('link', { name: 'Computers' }), {
      key: 'Tab',
      code: 'Tab',
    });

    expect(button).toHaveAttribute('aria-expanded', 'true');
  });

  it('closes when the user clicks a link inside', () => {
    const button = renderOpenMenu();

    fireEvent.click(screen.getByRole('link', { name: 'Computers' }));

    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes when the click lands on an element within the link', () => {
    const button = renderOpenMenu();

    fireEvent.click(screen.getByText('Computers'));

    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('stays open when the user clicks other content inside', () => {
    const button = renderOpenMenu();

    fireEvent.click(screen.getByText('Signed in as admin'));

    expect(button).toHaveAttribute('aria-expanded', 'true');
  });
});
