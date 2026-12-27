import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CoverageStrip } from '@/components/ui/CoverageStrip';

type TCounts = Record<
  'confirmed' | 'outstanding' | 'failed' | 'silent',
  number
>;

function renderStrip(counts: TCounts) {
  const { container } = render(<CoverageStrip counts={counts} />);
  const marks = [...container.querySelectorAll<HTMLElement>('[data-status]')];
  return {
    container,
    statuses: marks.map((mark) => mark.dataset.status),
    segments: marks.map((mark) => [mark.dataset.status, mark.style.flexGrow]),
  };
}

describe('CoverageStrip', () => {
  it('renders nothing when there are no computers', () => {
    const { container } = renderStrip({
      confirmed: 0,
      outstanding: 0,
      failed: 0,
      silent: 0,
    });

    expect(container).toBeEmptyDOMElement();
  });

  it('shows one cell per computer, ordered by status', () => {
    const { statuses } = renderStrip({
      silent: 1,
      failed: 1,
      outstanding: 1,
      confirmed: 2,
    });

    expect(statuses).toEqual([
      'confirmed',
      'confirmed',
      'outstanding',
      'failed',
      'silent',
    ]);
  });

  it('still shows one cell per computer at 60 computers', () => {
    const { statuses } = renderStrip({
      confirmed: 40,
      outstanding: 12,
      failed: 5,
      silent: 3,
    });

    expect(statuses).toEqual([
      ...Array<string>(40).fill('confirmed'),
      ...Array<string>(12).fill('outstanding'),
      ...Array<string>(5).fill('failed'),
      ...Array<string>(3).fill('silent'),
    ]);
  });

  it('switches to one segment per status at 61 computers', () => {
    const { segments } = renderStrip({
      confirmed: 41,
      outstanding: 12,
      failed: 5,
      silent: 3,
    });

    expect(segments).toEqual([
      ['confirmed', '41'],
      ['outstanding', '12'],
      ['failed', '5'],
      ['silent', '3'],
    ]);
  });

  it('sizes segments by count and leaves out statuses without computers', () => {
    const { segments } = renderStrip({
      silent: 6,
      failed: 0,
      outstanding: 22,
      confirmed: 431,
    });

    expect(segments).toEqual([
      ['confirmed', '431'],
      ['outstanding', '22'],
      ['silent', '6'],
    ]);
  });

  it.each([
    {
      shape: 'cells',
      counts: { confirmed: 2, outstanding: 1, failed: 1, silent: 1 },
    },
    {
      shape: 'segments',
      counts: { confirmed: 431, outstanding: 22, failed: 0, silent: 6 },
    },
  ])(
    'is hidden from assistive technology and has no text as $shape',
    ({ counts }) => {
      const { container } = renderStrip(counts);

      expect(container.childElementCount).toBe(1);
      expect(container.firstElementChild).toHaveAttribute(
        'aria-hidden',
        'true',
      );
      expect(container).toHaveTextContent(/^$/);
    },
  );
});
