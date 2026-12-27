import request, { type Response } from 'supertest';
import { addComputer } from '../../../../../../test/computers/computer-ports.js';
import {
  type ComputersApp,
  issueAdministratorToken,
  startComputersApp,
  stopComputersApp,
} from '../../../../../../test/computers/start-computers-app.js';

describe('GET /computers', () => {
  let started: ComputersApp | undefined;
  let api: ComputersApp;

  beforeEach(async () => {
    started = api = await startComputersApp();
    api.currentPolicy.publish(3);
  });

  afterEach(async () => {
    await stopComputersApp(started);
    started = undefined;
  });

  async function list(query = '', token?: string): Promise<Response> {
    const bearer = token ?? (await issueAdministratorToken());
    return request(api.server)
      .get(`/computers${query}`)
      .set('Authorization', `Bearer ${bearer}`);
  }

  async function listedNames(query: string): Promise<string[]> {
    const response = await list(query);
    expect(response.status).toBe(200);
    const { items } = response.body as { items: { name: string }[] };
    return items.map(({ name }) => name);
  }

  it('answers 200 with only what the dashboard shows', async () => {
    await addComputer(api, {
      id: 'computer-1',
      appliedVersion: 3,
      appliedDigest: api.currentPolicy.digestFor('windows'),
      confirmedAt: new Date('2026-03-05T09:00:00.000Z'),
      restoredAt: new Date('2026-03-06T09:00:00.123Z'),
      reportedRestoredAt: new Date('2026-03-06T09:30:00.000Z'),
    });
    await addComputer(api, {
      id: 'computer-2',
      name: 'TRN-MB-0007',
      platform: 'macos',
      enrolledAt: new Date('2026-03-10T08:00:00.000Z'),
      lastCheckInAt: null,
    });

    const response = await list();

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      policyVersion: 3,
      counts: { confirmed: 1, outstanding: 1, failed: 0, silent: 0 },
      items: [
        {
          id: 'computer-2',
          name: 'TRN-MB-0007',
          platform: 'macos',
          agentVersion: '0.1.0',
          status: 'outstanding',
          appliedVersion: null,
          confirmedAt: null,
          lastCheckInAt: null,
          enrolledAt: '2026-03-10T08:00:00.000Z',
          restoredAt: null,
        },
        {
          id: 'computer-1',
          name: 'TRN-LT-0142',
          platform: 'windows',
          agentVersion: '0.1.0',
          status: 'confirmed',
          appliedVersion: 3,
          confirmedAt: '2026-03-05T09:00:00.000Z',
          lastCheckInAt: '2026-03-10T08:59:00.000Z',
          enrolledAt: '2026-03-01T09:00:00.000Z',
          restoredAt: '2026-03-06T09:00:00.123Z',
        },
      ],
    });
  });

  it.each([
    ['?status=failed&search=lt', ['LT-failed']],
    ['?status=&search=', ['LT-failed', 'MB-failed', 'LT-outstanding']],
  ])('filters by %s', async (query, names) => {
    const failure = 'write_failed';
    await addComputer(api, { id: '1', name: 'LT-failed', failure });
    await addComputer(api, { id: '2', name: 'MB-failed', failure });
    await addComputer(api, { id: '3', name: 'LT-outstanding' });

    expect(await listedNames(query)).toEqual(names);
  });

  it.each(['?status=broken', '?search=a&search=b', '?page=2'])(
    'answers 400 to %s',
    async (query) => {
      expect((await list(query)).status).toBe(400);
    },
  );

  it('answers 401 without a token and to the credential of an agent', async () => {
    const credential = await addComputer(api);

    const withoutToken = await request(api.server).get('/computers');

    expect(withoutToken.status).toBe(401);
    expect((await list('', credential)).status).toBe(401);
  });
});
