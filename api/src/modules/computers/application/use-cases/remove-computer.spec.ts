import {
  addComputer,
  type ComputerPorts,
  createComputerPorts,
} from '../../../../../test/computers/computer-ports.js';
import {
  ComputerNotFoundError,
  UnknownCredentialError,
} from '../../domain/computer-errors.js';
import { AuthenticateComputer } from './authenticate-computer.js';
import { EnrollComputer } from './enroll-computer.js';
import { ListComputers } from './list-computers.js';
import { RemoveComputer } from './remove-computer.js';

describe('RemoveComputer', () => {
  let ports: ComputerPorts;
  let removeComputer: RemoveComputer;
  let listComputers: ListComputers;

  beforeEach(() => {
    ports = createComputerPorts();
    removeComputer = new RemoveComputer(ports.computers);
    listComputers = new ListComputers(
      ports.computers,
      ports.currentPolicy,
      ports.clock,
    );
  });

  it('takes the computer off the list and ends its credential', async () => {
    const credential = await addComputer(ports, { id: 'computer-1' });
    await addComputer(ports, { id: 'computer-2' });

    await removeComputer.execute('computer-1');

    const { items } = await listComputers.execute({});
    expect(items.map(({ id }) => id)).toEqual(['computer-2']);
    await expect(
      new AuthenticateComputer(ports.computers, ports.credentials).execute(
        credential,
      ),
    ).rejects.toBeInstanceOf(UnknownCredentialError);
  });

  it('refuses an unknown computer', async () => {
    await addComputer(ports, { id: 'computer-1' });

    await expect(removeComputer.execute('computer-2')).rejects.toBeInstanceOf(
      ComputerNotFoundError,
    );
  });

  it('lets the machine enroll again as a new computer without history', async () => {
    await addComputer(ports, {
      machineId: 'machine-1',
      appliedVersion: 3,
      confirmedAt: new Date('2026-03-05T09:00:00.000Z'),
      restoredAt: new Date('2026-03-06T09:00:00.000Z'),
    });
    await removeComputer.execute('computer-1');

    const { computerId } = await new EnrollComputer(
      ports.computers,
      ports.enrollmentKey,
      ports.credentials,
      ports.clock,
    ).execute({
      enrollmentKey: 'enrollment-key',
      machineId: 'machine-1',
      name: 'TRN-LT-0142',
      platform: 'windows',
      agentVersion: '0.1.0',
    });

    expect(computerId).not.toBe('computer-1');
    const { items } = await listComputers.execute({});
    expect(items).toMatchObject([
      {
        id: computerId,
        appliedVersion: null,
        confirmedAt: null,
        lastCheckInAt: null,
        enrolledAt: new Date('2026-03-10T09:00:00.000Z'),
        restoredAt: null,
      },
    ]);
  });
});
