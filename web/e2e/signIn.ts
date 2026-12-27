import { type BrowserContext, type Page, expect } from '@playwright/test';
import { administrator } from './administrator';

/** Opens a page as the administrator. Use `test` from `./fixtures` with it. */
export async function signIn(page: Page, path = '/en') {
  await page.goto('/en/login');
  await submitSignIn(page);
  await expect(page).toHaveURL('/en');
  if (path !== '/en') await page.goto(path);
}

/** Fills in the login page that is open, in either language, and sends it. */
export async function submitSignIn(
  page: Page,
  { email, password } = administrator,
) {
  // Next.js keeps the page left behind in the DOM, hidden.
  const field = (label: RegExp) =>
    page.getByLabel(label).filter({ visible: true });
  await field(/^(Email|Електронна пошта)$/).fill(email);
  await field(/^(Password|Пароль)$/).fill(password);
  await page.getByRole('button', { name: /^(Sign in|Увійти)$/ }).click();
}

/** The access token first, then the refresh token. */
export async function sessionCookies(context: BrowserContext) {
  const cookies = await context.cookies();
  return cookies
    .filter(({ name }) => ['access_token', 'refresh_token'].includes(name))
    .sort((a, b) => a.name.localeCompare(b.name));
}
