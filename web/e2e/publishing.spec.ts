import type { Page } from '@playwright/test';
import { administrator } from './administrator';
import { expect, test } from './fixtures';
import { signIn } from './signIn';

// The end of it tells the message from the policy status under the heading.
const PUBLISHED = /Version (\d+) is published\. Computers confirm it/;

const switches = (page: Page) => page.getByRole('switch');
const connector = (page: Page, name: string) =>
  page.getByRole('switch', { name, exact: true });

/** Switches one connector, publishes that, and returns the new version. */
async function publishSwitching(page: Page, name: string, group: string) {
  await connector(page, name).click();
  await page.getByRole('button', { name: 'Review and publish' }).click();

  const review = page.getByRole('dialog', { name: 'Publish 1 change?' });
  await expect(
    review.getByRole('list', { name: group }).getByRole('listitem'),
  ).toHaveText([name]);
  await review.getByRole('button', { name: 'Publish', exact: true }).click();

  const message = page.getByText(PUBLISHED);
  await expect(message).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
  const [, version] = PUBLISHED.exec(await message.innerText()) ?? [];
  return version;
}

test('an administrator approves a blocked connector and finds it in the history', async ({
  page,
}) => {
  await signIn(page);
  // The last one, so that the message at the top is scrolled out of sight.
  const name = await switches(page).last().getAttribute('aria-label');
  if (!name) throw new Error('The last switch has no connector name');

  // An earlier run left it approved.
  if (await connector(page, name).isChecked()) {
    await publishSwitching(page, name, 'Will be blocked');
  }
  await expect(connector(page, name)).not.toBeChecked();

  const version = await publishSwitching(page, name, 'Will be approved');

  const focused = page.locator(':focus');
  await expect(focused).toHaveText(PUBLISHED);
  await expect(focused).toBeInViewport();
  await expect(connector(page, name)).toBeChecked();

  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'History' })
    .click();
  const entry = page
    .getByRole('table', { name: 'Published policies' })
    .getByRole('row')
    .filter({
      has: page.getByRole('rowheader', { name: version, exact: true }),
    });
  await expect(entry.getByRole('cell')).toHaveText(
    [/\d/, administrator.email, name, 'None'],
    // Leaves out the column names that only a phone shows.
    { useInnerText: true },
  );
});
