import { randomInt } from 'node:crypto';
import { test as base } from '@playwright/test';

export { expect } from '@playwright/test';

const randomAddress = () =>
  ['10', randomInt(256), randomInt(256), randomInt(1, 255)].join('.');

/** Each test is its own visitor: the API limits sign-ins per client address. */
export const test = base.extend({
  extraHTTPHeaders: async ({ extraHTTPHeaders }, provide) => {
    await provide({ ...extraHTTPHeaders, 'X-Forwarded-For': randomAddress() });
  },
});
