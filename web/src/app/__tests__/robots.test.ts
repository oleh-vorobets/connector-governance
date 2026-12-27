import { afterEach, describe, expect, it, vi } from 'vitest';
import robots from '../robots';

describe('robots', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('disallows everything for every user agent and names no sitemap, without SITE_URL', () => {
    vi.stubEnv('SITE_URL', undefined);

    expect(robots()).toStrictEqual({
      rules: { userAgent: '*', disallow: '/' },
    });
  });
});
