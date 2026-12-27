import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { PolicyStatusView } from '@/features/connectors/PolicyStatus/PolicyStatusView';
import en from '@/i18n/messages/en.json';
import uk from '@/i18n/messages/uk.json';

type TCounts = [
  confirmed: number,
  outstanding: number,
  failed: number,
  silent: number,
];

const messages = { en, uk };

function policy(
  policyVersion: number,
  [confirmed, outstanding, failed, silent]: TCounts,
) {
  return {
    policyVersion,
    counts: { confirmed, outstanding, failed, silent },
  };
}

function renderStatus(
  data?: ReturnType<typeof policy>,
  locale: keyof typeof messages = 'en',
) {
  const { container } = render(
    <NextIntlClientProvider locale={locale} messages={messages[locale]}>
      <PolicyStatusView data={data} />
    </NextIntlClientProvider>,
  );
  const text = container.textContent.replace(/\s+/g, ' ').trim();
  return { container, text };
}

function expectNothingHighlighted(container: HTMLElement) {
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(container.querySelector('mark')).not.toBeInTheDocument();
}

describe('PolicyStatusView with a published policy', () => {
  it('says how many computers follow it and why the others do not', () => {
    const { text } = renderStatus(policy(14, [9, 1, 1, 1]));

    expect(text).toBe(
      'Version 14 is in force on 9 of 12 computers. 3 need attention: 1 outstanding, 1 reported a failure, 1 silent for over 24 hours.',
    );
  });

  it('highlights only how many need attention and links them to the list', () => {
    const { container } = renderStatus(policy(14, [9, 1, 1, 1]));

    const link = screen.getByRole('link', {
      name: '3 need attention',
    });
    expect(link).toHaveAttribute('href', '/en/computers');
    const marks = container.querySelectorAll('mark');
    expect(marks).toHaveLength(1);
    expect(marks[0]).toContainElement(link);
    expect(marks[0]).toHaveTextContent(/^3 need attention$/);
  });

  it.each<[string, TCounts, string]>([
    [
      'silent',
      [11, 0, 0, 1],
      'Version 14 is in force on 11 of 12 computers. 1 needs attention: 1 silent for over 24 hours.',
    ],
    [
      'outstanding, when nobody confirmed',
      [0, 12, 0, 0],
      'Version 14 is in force on 0 of 12 computers. 12 need attention: 12 outstanding.',
    ],
  ])('names only the kinds that occur: %s', (_kind, counts, expected) => {
    expect(renderStatus(policy(14, counts)).text).toBe(expected);
  });

  it.each<[string, TCounts, string]>([
    [
      'all computers',
      [12, 0, 0, 0],
      'Version 14 is in force on all 12 computers.',
    ],
    [
      'the only computer',
      [1, 0, 0, 0],
      'Version 14 is in force on the only computer.',
    ],
  ])('highlights nothing when confirmed by %s', (_who, counts, expected) => {
    const { container, text } = renderStatus(policy(14, counts));

    expect(text).toBe(expected);
    expectNothingHighlighted(container);
  });

  it('does not claim to be in force when no computer is enrolled', () => {
    const { container, text } = renderStatus(policy(14, [0, 0, 0, 0]));

    expect(text).toBe(
      'Version 14 is published. No computer is enrolled yet, so nothing confirms it.',
    );
    expect(text).not.toContain('in force');
    expectNothingHighlighted(container);
  });
});

describe('PolicyStatusView before the first publication', () => {
  it('says how many computers confirmed that everything is blocked', () => {
    const { text } = renderStatus(policy(0, [9, 3, 0, 0]));

    expect(text).toBe(
      'Nothing is published yet, so no connector is approved. 9 of 12 computers confirmed that everything is blocked. 3 need attention: 3 outstanding.',
    );
    expect(
      screen.getByRole('link', { name: '3 need attention' }),
    ).toHaveAttribute('href', '/en/computers');
  });

  it('says that nothing confirms it when no computer is enrolled', () => {
    const { container, text } = renderStatus(policy(0, [0, 0, 0, 0]));

    expect(text).toBe(
      'Nothing is published yet, so no connector is approved. No computer is enrolled yet, so nothing confirms it.',
    );
    expectNothingHighlighted(container);
  });
});

describe('PolicyStatusView without data', () => {
  it('says that the counts could not be loaded and claims nothing else', () => {
    const { container, text } = renderStatus();

    expect(text).toBe(
      'The number of computers that follow the policy could not be loaded. Reload the page to try again.',
    );
    expect(text).not.toMatch(/version|in force|\d/i);
    expectNothingHighlighted(container);
  });
});

describe('PolicyStatusView in Ukrainian', () => {
  it.each<[TCounts, string]>([
    [
      [1, 1, 2, 5],
      'Версія 14 діє на 1 із 9 комп’ютерів. 8 потребують уваги: 1 очікується, 2 повідомили про збій, 5 мовчать понад добу.',
    ],
    [
      [20, 1, 0, 0],
      'Версія 14 діє на 20 із 21 комп’ютера. 1 потребує уваги: 1 очікується.',
    ],
    [
      [19, 2, 0, 0],
      'Версія 14 діє на 19 із 21 комп’ютера. 2 потребують уваги: 2 очікуються.',
    ],
    [[21, 0, 0, 0], 'Версія 14 діє на всіх комп’ютерах: 21.'],
  ])('uses the right plural forms for %j', (counts, expected) => {
    expect(renderStatus(policy(14, counts), 'uk').text).toBe(expected);
  });
});
