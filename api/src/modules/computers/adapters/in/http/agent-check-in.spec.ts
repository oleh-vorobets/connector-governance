import request, { type Response } from 'supertest';
import { addComputer } from '../../../../../../test/computers/computer-ports.js';
import {
  type ComputersApp,
  report,
  startComputersApp,
  stopComputersApp,
} from '../../../../../../test/computers/start-computers-app.js';

describe('POST /agent/check-in', () => {
  let started: ComputersApp | undefined;
  let api: ComputersApp;
  let credential: string;

  beforeEach(async () => {
    started = api = await startComputersApp();
    api.currentPolicy.publish(3);
    credential = await addComputer(api, { platform: 'linux' });
  });

  afterEach(async () => {
    await stopComputersApp(started);
    started = undefined;
  });

  async function checkIn(changes: object = {}): Promise<Response> {
    return request(api.server)
      .post('/agent/check-in')
      .set('Authorization', `Bearer ${credential}`)
      .send({ ...report, ...changes });
  }

  it('answers 200 with the policy and stores the report', async () => {
    const response = await checkIn({ failure: 'write_failed' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      policy: {
        version: 3,
        digest: api.currentPolicy.digestFor('linux'),
        files: [{ path: 'requirements.toml', contents: 'policy 3 for linux' }],
      },
      checkInSeconds: 60,
    });
    await expect(api.computers.findAll()).resolves.toMatchObject([
      { ...report, failure: 'write_failed' },
    ]);
  });

  it('answers 200 without a policy when it is already applied', async () => {
    const response = await checkIn({
      appliedVersion: 3,
      appliedDigest: api.currentPolicy.digestFor('linux'),
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ policy: null, checkInSeconds: 60 });
  });

  it('answers 200 with the policy to a computer that lost its files', async () => {
    const lost = {
      appliedVersion: null,
      appliedDigest: null,
      failure: 'write_failed',
    };

    const response = await checkIn(lost);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ policy: { version: 3 } });
    await expect(api.computers.findAll()).resolves.toMatchObject([
      { ...lost, confirmedAt: null },
    ]);
  });

  it.each([0, 2_147_483_647])(
    'accepts %s as the applied version',
    async (appliedVersion) => {
      expect((await checkIn({ appliedVersion })).status).toBe(200);
    },
  );

  it.each([
    ['2026-03-10T08:59:58.123456789Z', '2026-03-10T08:59:58.123Z'],
    ['2026-03-10T10:59:58+02:00', '2026-03-10T08:59:58.000Z'],
  ])('keeps the repair time %s as %s', async (restoredAt, kept) => {
    const response = await checkIn({ restoredAt });

    expect(response.status).toBe(200);
    await expect(api.computers.findAll()).resolves.toMatchObject([
      { restoredAt: new Date(kept) },
    ]);
  });

  it.each([
    ['no agent version', { agentVersion: undefined }],
    ['no name', { name: undefined }],
    ['no applied version', { appliedVersion: undefined }],
    ['no applied digest', { appliedDigest: undefined }],
    ['no failure', { failure: undefined }],
    ['no repair time', { restoredAt: undefined }],
    ['an empty agent version', { agentVersion: '' }],
    ['an agent version of 33 characters', { agentVersion: '1'.repeat(33) }],
    ['an agent version with a line break', { agentVersion: '0.1\n0' }],
    ['an empty name', { name: '' }],
    ['a name of 256 characters', { name: 'a'.repeat(256) }],
    ['a name with a null character', { name: 'TRN\u0000' }],
    ['a negative version', { appliedVersion: -1 }],
    ['a fractional version', { appliedVersion: 1.5 }],
    ['a version in a string', { appliedVersion: '3' }],
    ['a version above 32 bits', { appliedVersion: 2_147_483_648 }],
    ['an unknown failure', { failure: 'disk_full' }],
    ['a date without a time', { restoredAt: '2026-03-10' }],
    ['a time without a zone', { restoredAt: '2026-03-10T09:00:00' }],
    ['a day that does not exist', { restoredAt: '2026-02-30T09:00:00Z' }],
    ['a word for a time', { restoredAt: 'yesterday' }],
    ['the zero time of Go', { restoredAt: '0001-01-01T00:00:00Z' }],
    ['an extra field', { machineId: 'a'.repeat(64) }],
  ])('answers 400 to %s and stores nothing', async (_case, changes) => {
    const stored = await api.computers.findAll();

    const response = await checkIn(changes);

    expect(response.status).toBe(400);
    await expect(api.computers.findAll()).resolves.toEqual(stored);
  });

  it.each([
    ['an empty digest', ''],
    ['a digest of 63 characters', 'a'.repeat(63)],
    ['a digest of 65 characters', 'a'.repeat(65)],
    ['a digest in upper case', 'A'.repeat(64)],
    ['a digest that is not hex', 'g'.repeat(64)],
    ['a digest in a list', ['a'.repeat(64)]],
  ])('answers 400 to %s after accepting a valid one', async (_case, value) => {
    expect((await checkIn({ appliedDigest: 'a'.repeat(64) })).status).toBe(200);
    const stored = await api.computers.findAll();

    const response = await checkIn({ appliedDigest: value });

    expect(response.status).toBe(400);
    await expect(api.computers.findAll()).resolves.toEqual(stored);
  });
});
