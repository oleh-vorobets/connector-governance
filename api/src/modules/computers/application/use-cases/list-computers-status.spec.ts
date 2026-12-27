import {
  addComputer,
  createComputerPorts,
} from '../../../../../test/computers/computer-ports.js';
import { ListComputers } from './list-computers.js';

const EXACTLY_24H_AGO = new Date('2026-03-09T09:00:00.000Z');
const JUST_UNDER_24H_AGO = new Date('2026-03-09T09:00:00.001Z');

describe('ListComputers status', () => {
  it.each([
    {
      case: 'a last check-in 24 hours ago',
      applied: 'windows',
      computer: { appliedVersion: 3, lastCheckInAt: EXACTLY_24H_AGO },
      status: 'silent',
    },
    {
      case: 'a last check-in 1 ms less than 24 hours ago',
      applied: 'windows',
      computer: { appliedVersion: 3, lastCheckInAt: JUST_UNDER_24H_AGO },
      status: 'confirmed',
    },
    {
      case: 'no check-in since enrolling 24 hours ago',
      computer: { lastCheckInAt: null, enrolledAt: EXACTLY_24H_AGO },
      status: 'silent',
    },
    {
      case: 'no check-in since enrolling 1 ms less than 24 hours ago',
      computer: { lastCheckInAt: null, enrolledAt: JUST_UNDER_24H_AGO },
      status: 'outstanding',
    },
    {
      case: 'a failure with the current files reported 24 hours ago',
      applied: 'windows',
      computer: { failure: 'write_failed', lastCheckInAt: EXACTLY_24H_AGO },
      status: 'silent',
    },
    {
      case: 'a failure while the current files are applied',
      applied: 'windows',
      computer: { failure: 'invalid_policy', appliedVersion: 3 },
      status: 'failed',
    },
    {
      case: 'the current files under another version',
      applied: 'windows',
      computer: { appliedVersion: 2 },
      status: 'confirmed',
    },
    {
      case: 'the current files of its own platform',
      applied: 'macos',
      computer: { platform: 'macos', appliedVersion: 3 },
      status: 'confirmed',
    },
    {
      case: 'the current files of another platform',
      applied: 'linux',
      computer: { appliedVersion: 3 },
      status: 'outstanding',
    },
    {
      case: 'other files under the current version',
      computer: { appliedVersion: 3, appliedDigest: 'a'.repeat(64) },
      status: 'outstanding',
    },
    {
      case: 'the current version without a digest',
      computer: { appliedVersion: 3, appliedDigest: null },
      status: 'outstanding',
    },
    {
      case: 'the files of version 0 while it is current',
      policyVersion: 0,
      applied: 'windows',
      computer: { appliedVersion: 0 },
      status: 'confirmed',
    },
    {
      case: 'nothing applied while version 0 is current',
      policyVersion: 0,
      computer: { appliedVersion: null, appliedDigest: null },
      status: 'outstanding',
    },
  ] as const)(
    'is $status for $case',
    async ({ computer, status, applied, policyVersion = 3 }) => {
      const ports = createComputerPorts();
      ports.currentPolicy.publish(policyVersion);
      await addComputer(ports, {
        appliedDigest: applied ? ports.currentPolicy.digestFor(applied) : null,
        ...computer,
      });

      const { items, counts } = await new ListComputers(
        ports.computers,
        ports.currentPolicy,
        ports.clock,
      ).execute({});

      expect(items).toMatchObject([{ status }]);
      expect(counts).toEqual({
        confirmed: 0,
        outstanding: 0,
        failed: 0,
        silent: 0,
        [status]: 1,
      });
    },
  );
});
