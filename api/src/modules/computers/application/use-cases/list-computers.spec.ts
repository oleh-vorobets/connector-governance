import {
  addComputer,
  type ComputerPorts,
  createComputerPorts,
} from '../../../../../test/computers/computer-ports.js';
import { ListComputers } from './list-computers.js';

const LONG_AGO = new Date('2026-03-02T09:00:00.000Z');

describe('ListComputers', () => {
  let ports: ComputerPorts;
  let listComputers: ListComputers;

  const listedNames = async (
    filters: Parameters<ListComputers['execute']>[0],
  ) => {
    const { items } = await listComputers.execute(filters);
    return items.map(({ name }) => name);
  };

  beforeEach(() => {
    ports = createComputerPorts();
    ports.currentPolicy.publish(3);
    listComputers = new ListComputers(
      ports.computers,
      ports.currentPolicy,
      ports.clock,
    );
  });

  it('is empty before any computer enrolls', async () => {
    await expect(listComputers.execute({})).resolves.toEqual({
      policyVersion: 3,
      counts: { confirmed: 0, outstanding: 0, failed: 0, silent: 0 },
      items: [],
    });
  });

  it('shows a computer without its machine id, its digest, or what its clock said', async () => {
    await addComputer(ports, {
      appliedVersion: 3,
      appliedDigest: ports.currentPolicy.digestFor('windows'),
      confirmedAt: new Date('2026-03-05T09:00:00.000Z'),
      restoredAt: new Date('2026-03-06T09:00:00.000Z'),
      reportedRestoredAt: new Date('2026-03-06T09:30:00.000Z'),
    });

    const { items } = await listComputers.execute({});

    expect(items).toStrictEqual([
      {
        id: 'computer-1',
        name: 'TRN-LT-0142',
        platform: 'windows',
        agentVersion: '0.1.0',
        status: 'confirmed',
        appliedVersion: 3,
        confirmedAt: new Date('2026-03-05T09:00:00.000Z'),
        lastCheckInAt: new Date('2026-03-10T08:59:00.000Z'),
        enrolledAt: new Date('2026-03-01T09:00:00.000Z'),
        restoredAt: new Date('2026-03-06T09:00:00.000Z'),
      },
    ]);
  });

  it('puts computers needing attention first, then sorts by name and id', async () => {
    const appliedDigest = ports.currentPolicy.digestFor('windows');
    const computers = [
      { id: '1', name: 'a-confirmed', appliedDigest },
      { id: '2', name: 'charlie' },
      { id: '3', name: 'bravo' },
      { id: '4', name: 'alpha' },
      { id: '0', name: 'BRAVO' },
      { id: '5', name: 'y-silent', lastCheckInAt: LONG_AGO },
      { id: '6', name: 'z-failed', failure: 'write_failed' },
    ] as const;
    for (const computer of computers) await addComputer(ports, computer);

    await expect(listedNames({})).resolves.toEqual([
      'z-failed',
      'y-silent',
      'alpha',
      'BRAVO',
      'bravo',
      'charlie',
      'a-confirmed',
    ]);
  });

  it('combines status and search but counts every computer', async () => {
    const appliedDigest = ports.currentPolicy.digestFor('windows');
    const computers = [
      { id: '1', name: 'Sales-1', failure: 'write_failed' },
      { id: '2', name: 'Design-1', failure: 'write_failed' },
      { id: '3', name: 'Sales-2', appliedDigest },
      { id: '4', name: 'Sales-3', lastCheckInAt: LONG_AGO },
      { id: '5', name: 'Sales-4' },
    ] as const;
    for (const computer of computers) await addComputer(ports, computer);

    const { counts, items } = await listComputers.execute({
      status: 'failed',
      search: 'sales',
    });

    expect(items.map(({ name }) => name)).toEqual(['Sales-1']);
    expect(counts).toEqual({
      confirmed: 1,
      outstanding: 1,
      failed: 2,
      silent: 1,
    });
    await expect(listedNames({ status: 'failed' })).resolves.toEqual([
      'Design-1',
      'Sales-1',
    ]);
  });

  it.each([
    ['lt-01', ['TRN-LT-0142']],
    ['TRN', ['TRN-LT-0142', 'trn_lt_7']],
    ['%', ['100% Design']],
    ['_', ['trn_lt_7']],
    ['.', []],
  ])('finds %j anywhere in the name', async (search, names) => {
    for (const name of ['TRN-LT-0142', 'trn_lt_7', '100% Design']) {
      await addComputer(ports, { id: name, name });
    }

    await expect(listedNames({ search })).resolves.toEqual(names);
  });

  it('lists the first 200 matches', async () => {
    for (let number = 100; number <= 300; number += 1) {
      await addComputer(ports, { id: `${number}`, name: `LT-${number}` });
    }

    const { counts, items } = await listComputers.execute({});

    expect(counts.outstanding).toBe(201);
    expect(items).toHaveLength(200);
    expect(items.at(-1)?.name).toBe('LT-299');
    await expect(listedNames({ search: 'lt-300' })).resolves.toEqual([
      'LT-300',
    ]);
  });
});
