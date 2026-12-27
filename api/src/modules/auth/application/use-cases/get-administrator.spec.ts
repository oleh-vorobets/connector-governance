import { createAuthPorts } from '../../../../../test/auth/auth-ports.js';
import { NotAuthenticatedError } from '../../domain/auth-errors.js';
import { GetAdministrator } from './get-administrator.js';

describe('GetAdministrator', () => {
  const administrator = {
    id: 'administrator-1',
    email: 'admin@example.test',
    passwordHash: 'password-hash',
    createdAt: new Date('2026-01-05T10:00:00.000Z'),
  };

  it('returns the administrator with that id', async () => {
    const { administrators } = createAuthPorts();
    await administrators.save(administrator);

    await expect(
      new GetAdministrator(administrators).execute('administrator-1'),
    ).resolves.toEqual(administrator);
  });

  it('refuses an unknown id', async () => {
    const { administrators } = createAuthPorts();
    await administrators.save(administrator);

    await expect(
      new GetAdministrator(administrators).execute('administrator-2'),
    ).rejects.toBeInstanceOf(NotAuthenticatedError);
  });
});
