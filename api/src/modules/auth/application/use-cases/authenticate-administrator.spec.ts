import {
  type AuthPorts,
  createAuthPorts,
} from '../../../../../test/auth/auth-ports.js';
import { newSession } from '../../../../../test/auth/auth-records.js';
import type { AdministratorSession } from '../../domain/administrator-session.js';
import { NotAuthenticatedError } from '../../domain/auth-errors.js';
import { AuthenticateAdministrator } from './authenticate-administrator.js';

const subject = { administratorId: 'administrator-1', sessionId: 'session-1' };

describe('AuthenticateAdministrator', () => {
  let ports: AuthPorts;
  let authenticate: AuthenticateAdministrator;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-03-10T12:00:00.000Z');
    ports = createAuthPorts();
    authenticate = new AuthenticateAdministrator(
      ports.accessTokens,
      ports.sessions,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function store(overrides: Partial<AdministratorSession> = {}): void {
    ports.sessions.put(
      newSession('administrator-1', { id: 'session-1', ...overrides }),
    );
  }

  it('identifies the administrator of an active session', async () => {
    store();
    const token = await ports.accessTokens.issue(subject);

    await expect(authenticate.execute(token)).resolves.toEqual({
      id: 'administrator-1',
    });
  });

  it.each<[string, Partial<AdministratorSession>]>([
    ['is revoked', { revokedAt: new Date('2026-03-10T11:59:59.000Z') }],
    ['is expired', { expiresAt: new Date('2026-03-10T12:00:00.000Z') }],
    ['is unknown', { id: 'session-2' }],
    [
      'belongs to another administrator',
      { administratorId: 'administrator-2' },
    ],
  ])('refuses a token whose session %s', async (_case, overrides) => {
    store(overrides);
    const token = await ports.accessTokens.issue(subject);

    await expect(authenticate.execute(token)).rejects.toBeInstanceOf(
      NotAuthenticatedError,
    );
  });

  it.each(['', 'not-an-access-token'])(
    'refuses the token %j',
    async (token) => {
      store();

      await expect(authenticate.execute(token)).rejects.toBeInstanceOf(
        NotAuthenticatedError,
      );
    },
  );
});
