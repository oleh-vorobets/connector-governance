import { randomUUID } from 'node:crypto';
import type { AdministratorSession } from '../../src/modules/auth/domain/administrator-session.js';
import type { Administrator } from '../../src/modules/auth/domain/administrator.js';

/** Unique values by default, so tests can share one database. */
export function newAdministrator(
  overrides: Partial<Administrator> = {},
): Administrator {
  const id = randomUUID();
  return {
    id,
    email: `${id}@example.test`,
    passwordHash: `password-hash-${id}`,
    createdAt: new Date('2026-03-01T09:00:00.123Z'),
    ...overrides,
  };
}

export function newSession(
  administratorId: string,
  overrides: Partial<AdministratorSession> = {},
): AdministratorSession {
  const id = randomUUID();
  return {
    id,
    administratorId,
    tokenHash: `token-hash-${id}-0`,
    previousTokenHash: null,
    rotation: 0,
    rotatedAt: new Date('2026-03-01T09:00:00.456Z'),
    expiresAt: new Date('2026-03-31T09:00:00.456Z'),
    revokedAt: null,
    ...overrides,
  };
}
