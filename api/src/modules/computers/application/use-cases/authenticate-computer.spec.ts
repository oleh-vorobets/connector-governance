import {
  addComputer,
  type ComputerPorts,
  createComputerPorts,
} from '../../../../../test/computers/computer-ports.js';
import { UnknownCredentialError } from '../../domain/computer-errors.js';
import { AuthenticateComputer } from './authenticate-computer.js';

describe('AuthenticateComputer', () => {
  let ports: ComputerPorts;
  let authenticateComputer: AuthenticateComputer;

  beforeEach(() => {
    ports = createComputerPorts();
    authenticateComputer = new AuthenticateComputer(
      ports.computers,
      ports.credentials,
    );
  });

  it('identifies the computer a credential belongs to', async () => {
    await addComputer(ports, { id: 'computer-1' });
    const credential = await addComputer(ports, { id: 'computer-2' });

    await expect(authenticateComputer.execute(credential)).resolves.toEqual({
      id: 'computer-2',
      credentialHash: ports.credentials.hash(credential),
    });
  });

  it.each(['', 'not-a-credential'])(
    'refuses the credential %j',
    async (credential) => {
      await addComputer(ports);

      await expect(
        authenticateComputer.execute(credential),
      ).rejects.toBeInstanceOf(UnknownCredentialError);
    },
  );

  it('refuses a replaced credential and accepts the new one', async () => {
    const replaced = await addComputer(ports);
    const current = await addComputer(ports);

    await expect(authenticateComputer.execute(replaced)).rejects.toBeInstanceOf(
      UnknownCredentialError,
    );
    await expect(authenticateComputer.execute(current)).resolves.toEqual({
      id: 'computer-1',
      credentialHash: ports.credentials.hash(current),
    });
  });

  it('refuses the credential of a removed computer', async () => {
    const credential = await addComputer(ports);
    await ports.computers.remove('computer-1');

    await expect(
      authenticateComputer.execute(credential),
    ).rejects.toBeInstanceOf(UnknownCredentialError);
  });
});
