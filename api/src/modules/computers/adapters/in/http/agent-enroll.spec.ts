import request, { type Response } from 'supertest';
import {
  type ComputersApp,
  enrollment,
  startComputersApp,
  stopComputersApp,
} from '../../../../../../test/computers/start-computers-app.js';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

describe('POST /agent/enroll', () => {
  let started: ComputersApp | undefined;
  let api: ComputersApp;

  beforeEach(async () => {
    started = api = await startComputersApp();
  });

  afterEach(async () => {
    await stopComputersApp(started);
    started = undefined;
  });

  async function enroll(changes: object = {}): Promise<Response> {
    return request(api.server)
      .post('/agent/enroll')
      .send({ ...enrollment, ...changes });
  }

  it('answers 201 with the id and credential of the stored computer', async () => {
    const response = await enroll();

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      computerId: expect.stringMatching(UUID) as string,
      credential: expect.stringMatching(/^[\w-]{43}$/) as string,
    });
    const { computerId } = response.body as { computerId: string };
    const { machineId, name, platform, agentVersion } = enrollment;
    await expect(api.computers.findAll()).resolves.toMatchObject([
      { id: computerId, machineId, name, platform, agentVersion },
    ]);
  });

  it.each([
    ['1 character', { name: 'a', agentVersion: '1' }],
    [
      'the most characters',
      { name: 'Ж'.repeat(255), agentVersion: '1'.repeat(32) },
    ],
  ])('accepts a name and version of %s', async (_case, changes) => {
    expect((await enroll(changes)).status).toBe(201);
  });

  it('answers 401 to a wrong key', async () => {
    const response = await enroll({ enrollmentKey: 'wrong-key' });

    expect(response.status).toBe(401);
    await expect(api.computers.findAll()).resolves.toEqual([]);
  });

  it.each([
    ['a key that is not a string', { enrollmentKey: 42 }],
    ['a machine id of 63 characters', { machineId: 'a'.repeat(63) }],
    ['a machine id of 65 characters', { machineId: 'a'.repeat(65) }],
    ['a machine id in upper case', { machineId: 'A'.repeat(64) }],
    ['a machine id that is not hex', { machineId: 'g'.repeat(64) }],
    ['an unknown platform', { platform: 'solaris' }],
    ['an empty name', { name: '' }],
    ['a name of 256 characters', { name: 'a'.repeat(256) }],
    ['a name with a null character', { name: 'TRN\u0000' }],
    ['a name with a delete character', { name: 'TRN\u007f' }],
    ['an empty agent version', { agentVersion: '' }],
    ['an agent version of 33 characters', { agentVersion: '1'.repeat(33) }],
    ['an agent version with a line break', { agentVersion: '0.1\n0' }],
    ['no key', { enrollmentKey: undefined }],
    ['no machine id', { machineId: undefined }],
    ['no name', { name: undefined }],
    ['no platform', { platform: undefined }],
    ['no agent version', { agentVersion: undefined }],
    ['an extra field', { owner: 'ada' }],
  ])('answers 400 to %s', async (_case, changes) => {
    const response = await enroll(changes);

    expect(response.status).toBe(400);
    await expect(api.computers.findAll()).resolves.toEqual([]);
  });
});
