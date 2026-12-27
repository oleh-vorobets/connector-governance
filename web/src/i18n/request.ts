import * as rootParams from 'next/root-params';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import type messages from './messages/en.json';
import { routing } from './routing';

export default getRequestConfig(async ({ locale: requested }) => {
  const locale = requested ?? (await currentLocale());
  if (!hasLocale(routing.locales, locale)) notFound();

  const file = (await import(`./messages/${locale}.json`)) as {
    default: typeof messages;
  };
  // One fixed zone: the server and the browser must print the same time.
  return {
    locale,
    messages: file.default,
    timeZone: process.env.TIME_ZONE || 'UTC',
  };
});

async function currentLocale() {
  try {
    return await rootParams.locale();
  } catch (error) {
    // Server Actions cannot read root params. The proxy leaves this header.
    const locale = (await headers()).get('x-next-intl-locale');
    if (!locale) throw error;
    return locale;
  }
}
