import request, { type Response } from 'supertest';
import {
  canva,
  figma,
  linear,
  notion,
  slack,
} from '../../../../../../test/policy/sample-connectors.js';
import {
  type PolicyApp,
  startPolicyApp,
} from '../../../../../../test/policy/start-policy-app.js';

const firstTime = '2026-03-01T09:00:00.123Z';
const secondTime = '2026-03-02T09:00:00.456Z';

describe('the policy routes', () => {
  let started: PolicyApp | undefined;
  let api: PolicyApp;

  beforeEach(async () => {
    started = api = await startPolicyApp();
  });

  afterEach(async () => {
    await started?.app.close();
    started = undefined;
    vi.unstubAllEnvs();
  });

  async function get(path: string): Promise<Response> {
    return request(api.server)
      .get(path)
      .set('Authorization', `Bearer ${api.accessToken}`);
  }

  async function post(body: object): Promise<Response> {
    return request(api.server)
      .post('/policy')
      .set('Authorization', `Bearer ${api.accessToken}`)
      .send(body);
  }

  async function publishTwice(): Promise<void> {
    api.clock.set(firstTime);
    const first = await post({
      basedOnVersion: 0,
      approvedConnectorIds: ['slack', 'figma'],
    });
    api.clock.set(secondTime);
    const second = await post({
      basedOnVersion: 1,
      approvedConnectorIds: ['slack', 'notion'],
    });
    expect([first.status, second.status]).toEqual([201, 201]);
  }

  it.each([
    ['get', '/connectors'],
    ['get', '/policy'],
    ['post', '/policy'],
    ['get', '/history'],
  ] as const)('%s %s answers 401 without a token', async (method, path) => {
    const response = await request(api.server)[method](path);

    expect(response.status).toBe(401);
  });

  it('GET /connectors answers the catalog with the state of each connector', async () => {
    await publishTwice();

    const response = await get('/connectors');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      { ...canva, approved: false, changedAt: null },
      { ...figma, approved: false, changedAt: secondTime },
      { ...linear, approved: false, changedAt: null },
      { ...notion, approved: true, changedAt: secondTime },
      { ...slack, approved: true, changedAt: firstTime },
    ]);
  });

  describe('GET /policy', () => {
    it('answers version 0 before the first publication', async () => {
      const response = await get('/policy');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        version: 0,
        publishedAt: null,
        publishedBy: null,
        approvedConnectorIds: [],
      });
    });

    it('answers the newest policy', async () => {
      await publishTwice();

      const response = await get('/policy');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        version: 2,
        publishedAt: secondTime,
        publishedBy: 'ada@example.test',
        approvedConnectorIds: ['notion', 'slack'],
      });
    });
  });

  it('GET /history answers what each version changed, newest first', async () => {
    await publishTwice();

    const response = await get('/history');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      {
        version: 2,
        publishedAt: secondTime,
        publishedBy: 'ada@example.test',
        approved: [{ id: 'notion', name: 'Notion' }],
        blocked: [{ id: 'figma', name: 'Figma' }],
      },
      {
        version: 1,
        publishedAt: firstTime,
        publishedBy: 'ada@example.test',
        approved: [
          { id: 'figma', name: 'Figma' },
          { id: 'slack', name: 'Slack' },
        ],
        blocked: [],
      },
    ]);
  });

  it.each([
    ['changes the email', 'new@example.test'],
    ['is gone', null],
  ])(
    'keeps the email from the publication when the administrator later %s',
    async (_case, email) => {
      await publishTwice();
      const [administrator] = api.administrators.all();
      vi.spyOn(api.administrators, 'findById').mockResolvedValue(
        administrator && email ? { ...administrator, email } : null,
      );

      const history = await get('/history');
      const policy = await get('/policy');

      const publishedBy = 'ada@example.test';
      expect(history.body).toMatchObject([{ publishedBy }, { publishedBy }]);
      expect(policy.body).toMatchObject({ publishedBy });
    },
  );
});
