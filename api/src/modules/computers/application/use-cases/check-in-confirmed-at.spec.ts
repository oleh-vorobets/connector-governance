import {
  addAuthenticatedComputer,
  type ComputerPorts,
  createComputerPorts,
} from '../../../../../test/computers/computer-ports.js';
import { CheckIn } from './check-in.js';

const EARLIER = new Date('2026-03-05T09:00:00.000Z');
const NOW = new Date('2026-03-10T09:00:00.000Z');
const A = 'a'.repeat(64);
const B = 'b'.repeat(64);

const reportOf = (
  appliedVersion: number | null,
  appliedDigest: string | null,
) => ({
  agentVersion: '0.1.0',
  name: 'TRN-LT-0142',
  appliedVersion,
  appliedDigest,
  failure: null,
  restoredAt: null,
});

/** Holds updates until two have arrived, then runs each at its own time. */
function makeTwoUpdatesMeet(
  { computers, clock }: ComputerPorts,
  times: string[],
): void {
  const update = computers.update.bind(computers);
  let release: () => void;
  const bothArrived = new Promise<void>((resolve) => {
    release = resolve;
  });
  let arrivals = 0;
  vi.spyOn(computers, 'update').mockImplementation(async (computer, change) => {
    arrivals += 1;
    if (arrivals === 2) release();
    await bothArrived;
    clock.set(times.shift() ?? 'no time left');
    return update(computer, change);
  });
}

describe('CheckIn confirmedAt', () => {
  let ports: ComputerPorts;
  let checkIn: CheckIn;

  beforeEach(() => {
    ports = createComputerPorts();
    checkIn = new CheckIn(ports.computers, ports.currentPolicy, ports.clock);
  });

  it.each([
    {
      behaviour: 'is now for the first files',
      from: [null, null],
      to: [0, A],
      confirmedAt: NOW,
    },
    {
      behaviour: 'is now for other files of a newer version',
      from: [2, A],
      to: [3, B],
      confirmedAt: NOW,
    },
    {
      behaviour: 'is now for other files of an older version',
      from: [3, A],
      to: [2, B],
      confirmedAt: NOW,
    },
    {
      behaviour: 'is now for other files of the same version',
      from: [3, A],
      to: [3, B],
      confirmedAt: NOW,
    },
    {
      behaviour: 'stays for the same files of the same version',
      from: [3, A],
      to: [3, A],
      confirmedAt: EARLIER,
    },
    {
      behaviour: 'stays for the same files of another version',
      from: [2, A],
      to: [3, A],
      confirmedAt: EARLIER,
    },
    {
      behaviour: 'is cleared when nothing is applied any more',
      from: [3, A],
      to: [null, null],
      confirmedAt: null,
    },
    {
      behaviour: 'is cleared when the digest is missing',
      from: [3, A],
      to: [3, null],
      confirmedAt: null,
    },
  ] as const)('$behaviour', async ({ from, to, confirmedAt }) => {
    const computer = await addAuthenticatedComputer(ports, {
      appliedVersion: from[0],
      appliedDigest: from[1],
      confirmedAt: from[1] === null ? null : EARLIER,
    });

    await checkIn.execute(computer, reportOf(to[0], to[1]));

    await expect(ports.computers.findAll()).resolves.toMatchObject([
      { appliedVersion: to[0], appliedDigest: to[1], confirmedAt },
    ]);
  });

  it('is set once by simultaneous check-ins that report the same new files', async () => {
    const computer = await addAuthenticatedComputer(ports, {
      appliedVersion: 2,
      appliedDigest: A,
      confirmedAt: EARLIER,
    });
    makeTwoUpdatesMeet(ports, [
      '2026-03-10T09:00:05.000Z',
      '2026-03-10T09:00:10.000Z',
    ]);

    await Promise.all([
      checkIn.execute(computer, reportOf(3, B)),
      checkIn.execute(computer, reportOf(3, B)),
    ]);

    await expect(ports.computers.findAll()).resolves.toMatchObject([
      {
        confirmedAt: new Date('2026-03-10T09:00:05.000Z'),
        lastCheckInAt: new Date('2026-03-10T09:00:10.000Z'),
      },
    ]);
  });
});
