import {
  addAuthenticatedComputer,
  createComputerPorts,
} from '../../../../../test/computers/computer-ports.js';
import { CheckIn } from './check-in.js';

const at = (time: string) => `2026-03-10T${time}:00.000Z`;

describe('CheckIn restoredAt', () => {
  it.each([
    {
      behaviour: 'records a reported time',
      checkIns: [{ now: '09:00', reported: '08:00' }],
      recorded: '08:00',
    },
    {
      behaviour: 'keeps the recorded time when none is reported',
      checkIns: [
        { now: '09:00', reported: '08:00' },
        { now: '09:01', reported: null },
      ],
      recorded: '08:00',
    },
    {
      behaviour: 'replaces the recorded time with a different one',
      checkIns: [
        { now: '09:00', reported: '08:00' },
        { now: '09:01', reported: '07:00' },
      ],
      recorded: '07:00',
    },
    {
      behaviour: 'records a time in the future as the time of the check-in',
      checkIns: [{ now: '09:00', reported: '09:30' }],
      recorded: '09:00',
    },
    {
      behaviour: 'keeps the first recorded time while a future one is repeated',
      checkIns: [
        { now: '09:00', reported: '09:30' },
        { now: '09:01', reported: '09:30' },
        { now: '09:45', reported: '09:30' },
      ],
      recorded: '09:00',
    },
    {
      behaviour: 'keeps the first recorded time when a future one returns',
      checkIns: [
        { now: '09:00', reported: '09:30' },
        { now: '09:01', reported: null },
        { now: '09:02', reported: '09:30' },
      ],
      recorded: '09:00',
    },
    {
      behaviour: 'replaces a time that was in the future with a different one',
      checkIns: [
        { now: '09:00', reported: '09:30' },
        { now: '10:00', reported: '09:50' },
      ],
      recorded: '09:50',
    },
  ])('$behaviour', async ({ checkIns, recorded }) => {
    const ports = createComputerPorts();
    const { computers, currentPolicy, clock } = ports;
    const checkIn = new CheckIn(computers, currentPolicy, clock);
    const computer = await addAuthenticatedComputer(ports);

    for (const { now, reported } of checkIns) {
      clock.set(at(now));
      await checkIn.execute(computer, {
        agentVersion: '0.1.0',
        name: 'TRN-LT-0142',
        appliedVersion: null,
        appliedDigest: null,
        failure: null,
        restoredAt: reported === null ? null : new Date(at(reported)),
      });
    }

    await expect(computers.findAll()).resolves.toMatchObject([
      { restoredAt: new Date(at(recorded)) },
    ]);
  });
});
