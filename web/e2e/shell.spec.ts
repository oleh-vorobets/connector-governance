import type { Page } from '@playwright/test';
import { administrator } from './administrator';
import { expect, test } from './fixtures';
import { signIn, submitSignIn } from './signIn';

const heading = (page: Page) => page.getByRole('heading', { level: 1 });

const languageLink = (page: Page, name: string) =>
  page
    .getByRole('group', { name: /^(Language|Мова)$/ })
    .getByRole('link', { name });

test('shows who is signed in', async ({ page }) => {
  await signIn(page);
  await expect(
    page.getByRole('banner').getByText(administrator.email),
  ).toBeVisible();
});

test('the navigation leads to every page and marks the current one', async ({
  page,
}) => {
  await signIn(page);
  const navigation = page.getByRole('navigation', { name: 'Main' });

  for (const [name, path] of [
    ['Computers', '/en/computers'],
    ['History', '/en/history'],
    ['Connectors', '/en'],
  ]) {
    await navigation.getByRole('link', { name }).click();
    await expect(page).toHaveURL(path);
    await expect(heading(page)).toHaveText(name);
    await expect(page).toHaveTitle(`${name} · Connector Governance`);
    await expect(navigation.locator('[aria-current="page"]')).toHaveText([
      name,
    ]);
  }
});

test('the language switch keeps the page and its query', async ({ page }) => {
  await signIn(page, '/en/computers?status=silent');

  await languageLink(page, 'Українська').click();
  await expect(page).toHaveURL('/uk/computers?status=silent');
  await expect(heading(page)).toHaveText('Комп’ютери');

  await languageLink(page, 'English').click();
  await expect(page).toHaveURL('/en/computers?status=silent');
  await expect(heading(page)).toHaveText('Computers');
});

test('the language switch on the login page keeps returnTo', async ({
  page,
}) => {
  const query = 'returnTo=%2Fcomputers%3Fstatus%3Dsilent';
  await page.goto(`/en/login?${query}`);

  await languageLink(page, 'Українська').click();
  await expect(page).toHaveURL(`/uk/login?${query}`);
  await expect(heading(page)).toHaveText('Вхід');

  await submitSignIn(page);
  await expect(page).toHaveURL('/uk/computers?status=silent');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the navigation opens from the menu and closes after a link', async ({
    page,
  }) => {
    await signIn(page);
    const navigation = page.getByRole('navigation', { name: 'Main' });
    await expect(heading(page)).toHaveText('Connectors');
    await expect(navigation).toBeHidden();

    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(navigation).toBeVisible();

    await navigation.getByRole('link', { name: 'Computers' }).click();
    await expect(page).toHaveURL('/en/computers');
    await expect(heading(page)).toHaveText('Computers');
    await expect(navigation).toBeHidden();
  });

  for (const [locale, signInTitle, computersTitle] of [
    ['en', 'Sign in', 'Computers'],
    ['uk', 'Вхід', 'Комп’ютери'],
  ]) {
    test(`nothing scrolls sideways in "${locale}"`, async ({ page }) => {
      const hiddenWidth = () =>
        page.evaluate(() => {
          const { scrollWidth, clientWidth } = document.documentElement;
          return scrollWidth - clientWidth;
        });

      await page.goto(`/${locale}/login`);
      await expect(heading(page)).toHaveText(signInTitle);
      expect(await hiddenWidth()).toBe(0);

      await signIn(page, `/${locale}/computers`);
      await expect(heading(page)).toHaveText(computersTitle);
      expect(await hiddenWidth()).toBe(0);
    });
  }
});

for (const { locale, navigation, title, back, home } of [
  {
    locale: 'en',
    navigation: 'Main',
    title: 'Page not found',
    back: 'Go to Connectors',
    home: 'Connectors',
  },
  {
    locale: 'uk',
    navigation: 'Головна навігація',
    title: 'Сторінку не знайдено',
    back: 'До конекторів',
    home: 'Конектори',
  },
]) {
  test(`an unknown page is a 404 inside the shell in "${locale}"`, async ({
    page,
  }) => {
    await signIn(page, `/${locale}`);

    const response = await page.goto(`/${locale}/no-such-page`);
    expect(response?.status()).toBe(404);
    await expect(heading(page)).toHaveText(title);
    await expect(
      page.getByRole('navigation', { name: navigation }),
    ).toBeVisible();

    await page.getByRole('link', { name: back }).click();
    await expect(page).toHaveURL(`/${locale}`);
    await expect(heading(page)).toHaveText(home);
  });
}

test('search engines are told not to index any page', async ({ page }) => {
  const robots = page.locator('meta[name="robots"]');

  await page.goto('/en/login');
  await expect(robots).toHaveAttribute('content', /noindex/);

  await signIn(page, '/en/computers');
  await expect(robots).toHaveAttribute('content', /noindex/);
});
