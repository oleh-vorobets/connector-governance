import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['en', 'uk'],
  defaultLocale: 'en',
  // Links to other languages in the response headers are for search engines.
  alternateLinks: false,
});

export type TLocale = (typeof routing.locales)[number];
