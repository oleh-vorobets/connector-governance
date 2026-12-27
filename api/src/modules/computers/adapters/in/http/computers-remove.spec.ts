import { randomUUID } from 'node:crypto';
import request, { type Response } from 'supertest';
import { addComputer } from '../../../../../../test/computers/computer-ports.js';
import {
  type ComputersApp,
  enrollment,
  issueAdministratorToken,
  report,
  startComputersApp,
  stopComputersApp,
} from '../../../../../../test/computers/start-computers-app.js';

describe('DELETE /computers/:id', () => {
  const id = randomUUID();
  let started: ComputersApp | undefined;
  let api: ComputersApp;
  let credential: string;

  beforeEach(async () => {
    started = api = await startComputersApp();
    const { machineId } = enrollment;
    credential = await addComputer(api, { id, machineId });
  });

  afterEach(async () => {
    await stopComputersApp(started);
    started = undefined;
  });

  async function remove(target: string): Promise<Response> {
    return request(api.server)
      .delete(`/computers/${target}`)
      .set('Authorization', `Bearer ${await issueAdministratorToken()}`);
  }

  it('answers 204, ends the credential, and lets the machine return as new', async () => {
    const response = await remove(id);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    const checkIn = await request(api.server)
      .post('/agent/check-in')
      .set('Authorization', `Bearer ${credential}`)
      .send(report);
    expect(checkIn.status).toBe(401);
    const enrolled = await request(api.server)
      .post('/agent/enroll')
      .send(enrollment);
    expect(enrolled.status).toBe(201);
    const { computerId } = enrolled.body as { computerId: string };
    expect(computerId).not.toBe(id);
  });

  it('answers 404 to an unknown id and keeps the other computers', async () => {
    expect((await remove(randomUUID())).status).toBe(404);

    expect((await remove(id)).status).toBe(204);
  });

  it('answers 404 to an id PostgreSQL would refuse, without looking it up', async () => {
    const lookUp = vi.spyOn(api.computers, 'remove');

    expect((await remove('computer-1')).status).toBe(404);

    expect(lookUp).not.toHaveBeenCalled();
    expect((await remove(id)).status).toBe(204);
  });

  it('answers 401 without a token and keeps the computer', async () => {
    const response = await request(api.server).delete(`/computers/${id}`);

    expect(response.status).toBe(401);
    await expect(api.computers.findAll()).resolves.toMatchObject([{ id }]);
  });
});
