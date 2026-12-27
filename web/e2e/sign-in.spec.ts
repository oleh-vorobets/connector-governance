import type { BrowserContext, Page } from '@playwright/test';
import { administrator } from './administrator';
import { expect, test } from './fixtures';
import { sessionCookies, signIn, submitSignIn } from './signIn';

const WRONG_DETAILS =
  'The email or password is wrong. Check both and try again.';
const TOO_MANY_ATTEMPTS = 'Too many attempts. Wait a minute, then try again.';

const wrongDetails = { ...administrator, password: 'not-the-password' };

const heading = (page: Page) => page.getByRole('heading', { level: 1 });
const alert = (page: Page) => page.getByRole('main').getByRole('alert');

async function expectLoginPage(page: Page) {
  await expect(page).toHaveURL((url) => url.pathname === '/en/login');
  await expect(heading(page)).toHaveText('Sign in');
}

async function replaceSession(context: BrowserContext, refreshToken: string) {
  await context.clearCookies({ name: 'access_token' });
  await context.addCookies([
    {
      name: 'refresh_token',
      value: refreshToken,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
    },
  ]);
}

test.describe('an English browser', () => {
  test.use({ locale: 'en-US' });

  test('is sent from the root to the English login page', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL('/en/login');
    await expect(heading(page)).toHaveText('Sign in');
  });
});

test('signing in returns to the page that was asked for', async ({ page }) => {
  await page.goto('/uk/computers?status=silent');
  await expect(page).toHaveURL((url) => url.pathname === '/uk/login');
  await expect(heading(page)).toHaveText('Вхід');

  await submitSignIn(page);
  await expect(page).toHaveURL('/uk/computers?status=silent');
  await expect(heading(page)).toHaveText('Комп’ютери');
});

test('a form sent as soon as it shows still returns to the page', async ({
  page,
  context,
}) => {
  // Several visits, because not every one is fast enough to lose the page.
  for (let visit = 1; visit <= 5; visit += 1) {
    await context.clearCookies();
    await page.goto('/en/login');
    await page.goto('/en/computers');
    await submitSignIn(page);
    await expect(page).toHaveURL('/en/computers');
  }
});

for (const returnTo of ['https://evil.example', '//evil.example']) {
  test(`signing in ignores returnTo=${returnTo}`, async ({ page }) => {
    await page.goto(`/en/login?returnTo=${returnTo}`);
    await submitSignIn(page);
    await expect(page).toHaveURL('/en');
    await expect(heading(page)).toHaveText('Connectors');
  });
}

test('a wrong password is explained and the email is kept', async ({
  page,
  context,
}) => {
  await page.goto('/en/login');
  await submitSignIn(page, wrongDetails);

  await expect(alert(page)).toHaveText(WRONG_DETAILS);
  await expect(page.getByLabel('Email')).toHaveValue(administrator.email);
  await expectLoginPage(page);
  expect(await sessionCookies(context)).toEqual([]);
});

test('empty fields are both pointed out', async ({ page }) => {
  await page.goto('/en/login');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.getByLabel('Email')).toHaveAccessibleDescription(
    'Enter your email.',
  );
  await expect(page.getByLabel('Password')).toHaveAccessibleDescription(
    'Enter your password.',
  );
});

test('the 11th attempt within a minute is refused', async ({
  page,
  context,
}) => {
  await page.goto('/en/login');
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    await submitSignIn(page, wrongDetails);
    // The form empties the password once the attempt is answered.
    await expect(page.getByLabel('Password')).toHaveValue('');
    await expect(alert(page)).toHaveText(WRONG_DETAILS);
  }

  await submitSignIn(page);
  await expect(alert(page)).toHaveText(TOO_MANY_ATTEMPTS);
  expect(await sessionCookies(context)).toEqual([]);
});

test('the tokens are kept out of reach of scripts', async ({
  page,
  context,
}) => {
  await signIn(page);

  const flags = { httpOnly: true, secure: true, sameSite: 'Lax' };
  expect(await sessionCookies(context)).toMatchObject([
    { name: 'access_token', ...flags },
    { name: 'refresh_token', ...flags },
  ]);
  const visible = await page.evaluate(() => document.cookie);
  expect(visible).not.toContain('access_token');
  expect(visible).not.toContain('refresh_token');
});

test('a session without an access token is refreshed', async ({
  page,
  context,
}) => {
  await signIn(page, '/en/computers');
  await context.clearCookies({ name: 'access_token' });

  await page.reload();
  await expect(page).toHaveURL('/en/computers');
  await expect(heading(page)).toHaveText('Computers');
  await expect(page.getByText(administrator.email)).toBeVisible();
  expect(await sessionCookies(context)).toMatchObject([
    { name: 'access_token', value: expect.stringMatching(/.+/) },
    { name: 'refresh_token' },
  ]);
});

test('a refresh token the API does not know ends the session', async ({
  page,
  context,
}) => {
  await signIn(page);
  // Leaves the site, so that no request in flight renews the cookies.
  await page.goto('about:blank');
  await replaceSession(context, 'garbage');

  await page.goto('/en/computers');
  await expectLoginPage(page);
  expect(await sessionCookies(context)).toEqual([]);
});

test('signing out ends the session for good', async ({ page, context }) => {
  await signIn(page);
  const [, refreshToken] = await sessionCookies(context);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expectLoginPage(page);
  expect(await sessionCookies(context)).toEqual([]);

  await page.goto('/en/computers');
  await expectLoginPage(page);

  await replaceSession(context, refreshToken.value);
  await page.goto('/en/computers');
  await expectLoginPage(page);
});
