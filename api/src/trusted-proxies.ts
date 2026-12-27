import { isIP } from 'node:net';
import type { NestExpressApplication } from '@nestjs/platform-express';

const RANGE_NAMES = ['loopback', 'linklocal', 'uniquelocal'];

// Trusting both ends of a public address space means trusting all of it, in
// whatever way the list spells that.
const PUBLIC_EXTREMES = [
  ['1.0.0.1', '223.255.255.254'],
  ['2000::1', '3fff::1'],
];

type Trusts = (address: string, hop: number) => boolean;

/**
 * Believes X-Forwarded-For from this machine and from the listed proxies only,
 * so an outside client cannot fake its address to escape the rate limit.
 */
export function trustProxies(app: NestExpressApplication, list: string): void {
  const proxies = list
    .split(',')
    .map((proxy) => proxy.trim())
    .filter(Boolean);

  // Express would read a bare number or a shortened address as another address.
  const invalid = proxies.find(
    (proxy) =>
      !RANGE_NAMES.includes(proxy) && isIP(proxy.split('/')[0] ?? '') === 0,
  );
  if (invalid !== undefined) {
    throw invalidList(`"${invalid}" is not an IP address or subnet`);
  }

  // Not app.set: Nest exits on its error before it can be explained here.
  const express = app.getHttpAdapter().getInstance();
  try {
    express.set('trust proxy', ['loopback', ...proxies]);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw invalidList(reason, error);
  }

  const trusts = express.get('trust proxy fn') as Trusts;
  if (PUBLIC_EXTREMES.some((ends) => ends.every((end) => trusts(end, 0)))) {
    throw invalidList(`"${list}" would trust every address`);
  }
}

function invalidList(reason: string, cause?: unknown): Error {
  return new Error(
    `TRUSTED_PROXIES must list the addresses or subnets of your own proxies, separated by commas: ${reason}`,
    { cause },
  );
}
