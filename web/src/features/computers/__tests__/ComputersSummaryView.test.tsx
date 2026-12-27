import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { ComputersSummaryView } from '@/features/computers/ComputersSummary/ComputersSummaryView';
import en from '@/i18n/messages/en.json';
import uk from '@/i18n/messages/uk.json';
import type { TComputerList } from '@/services/computers/types';
import { buildCounts } from './fixtures';

function renderSummary({
  policyVersion = 14,
  locale = 'en',
  ...counts
}: Partial<TComputerList['counts']> & {
  policyVersion?: number;
  locale?: 'en' | 'uk';
}) {
  const { container } = render(
    <NextIntlClientProvider
      locale={locale}
      messages={{ en, uk }[locale]}
      timeZone="UTC"
    >
      <ComputersSummaryView
        policyVersion={policyVersion}
        counts={buildCounts(counts)}
      />
    </NextIntlClientProvider>,
  );
  return { container, mark: container.querySelector('mark') };
}

describe('ComputersSummaryView', () => {
  it('says how many computers confirmed the version and marks how many need attention', () => {
    const { container, mark } = renderSummary({
      confirmed: 9,
      outstanding: 1,
      failed: 1,
      silent: 1,
    });

    expect(container).toHaveTextContent(
      'Version 14 is confirmed on 9 of 12 computers.',
    );
    expect(mark).toHaveTextContent(/^3 need attention$/);
  });

  it('uses the singular when one computer needs attention', () => {
    const { mark } = renderSummary({ confirmed: 11, silent: 1 });

    expect(mark).toHaveTextContent(/^1 needs attention$/);
  });

  it('marks nothing when every computer confirmed the version', () => {
    const { container, mark } = renderSummary({ confirmed: 12 });

    expect(container).toHaveTextContent(
      'Version 14 is confirmed on all 12 computers.',
    );
    expect(mark).toBeNull();
  });

  it.each([
    { computers: 'no computers', outstanding: 0 },
    { computers: 'some computers', outstanding: 3 },
  ])(
    'says that nothing is published yet with $computers',
    ({ outstanding }) => {
      const { container } = renderSummary({ policyVersion: 0, outstanding });

      expect(container).toHaveTextContent(
        'No policy has been published yet, so every connector is blocked.',
      );
      expect(container).not.toHaveTextContent('confirmed on');
    },
  );

  it('renders nothing when a policy is published but there are no computers', () => {
    const { container } = renderSummary({});

    expect(container).toBeEmptyDOMElement();
  });
});

describe('ComputersSummaryView in Ukrainian', () => {
  it.each([
    { total: 21, text: 'Версію 14 підтверджено на 9 із 21 комп’ютера.' },
    { total: 22, text: 'Версію 14 підтверджено на 9 із 22 комп’ютерів.' },
  ])('declines the noun after a total of $total', ({ total, text }) => {
    const { container } = renderSummary({
      locale: 'uk',
      confirmed: 9,
      outstanding: total - 9,
    });

    expect(container).toHaveTextContent(text);
  });

  it.each([
    { failed: 1, text: '1 потребує уваги' },
    { failed: 3, text: '3 потребують уваги' },
  ])('marks "$text"', ({ failed, text }) => {
    const { mark } = renderSummary({ locale: 'uk', confirmed: 9, failed });

    expect(mark?.textContent).toBe(text);
  });
});
