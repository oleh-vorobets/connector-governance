import { expect, test } from '@playwright/test';

test('search engines are told to stay away', async ({ request }) => {
  const robots = await request.get('/robots.txt');
  expect(await robots.text()).toContain('Disallow: /');
  expect((await request.get('/sitemap.xml')).status()).toBe(404);
});
