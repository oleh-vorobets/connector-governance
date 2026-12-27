import request, { type Response } from 'supertest';
import { makeFirstTwoReadsMeet } from '../../../../../../test/policy/make-first-two-reads-meet.js';
import {
  type PolicyApp,
  startPolicyApp,
} from '../../../../../../test/policy/start-policy-app.js';
import type { Policy } from '../../../domain/policy.js';

describe('POST /policy', () => {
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

  async function post(body: object): Promise<Response> {
    return request(api.server)
      .post('/policy')
      .set('Authorization', `Bearer ${api.accessToken}`)
      .send(body);
  }

  async function get(path: string): Promise<Response> {
    return request(api.server)
      .get(path)
      .set('Authorization', `Bearer ${api.accessToken}`);
  }

  it('answers 201 with the new policy', async () => {
    api.clock.set('2026-03-01T09:00:00.123Z');

    const response = await post({
      basedOnVersion: 0,
      approvedConnectorIds: ['slack', 'figma'],
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      version: 1,
      publishedAt: '2026-03-01T09:00:00.123Z',
      publishedBy: 'ada@example.test',
      approvedConnectorIds: ['figma', 'slack'],
    });
  });

  it.each([
    [409, 'a version that is not current', 1, ['slack']],
    [422, 'an unknown connector', 0, ['slack', 'jira']],
    [422, 'no change', 0, []],
  ])(
    'answers %i to %s',
    async (status, _case, basedOnVersion, approvedConnectorIds) => {
      const response = await post({ basedOnVersion, approvedConnectorIds });

      expect(response.status).toBe(status);
    },
  );

  it('accepts one of two simultaneous publications', async () => {
    makeFirstTwoReadsMeet(api.policies);

    const responses = await Promise.all(
      ['slack', 'figma'].map((id) =>
        post({ basedOnVersion: 0, approvedConnectorIds: [id] }),
      ),
    );

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
  });

  it('builds on the answer of GET /policy after a connector left the catalog', async () => {
    await post({ basedOnVersion: 0, approvedConnectorIds: ['slack', 'figma'] });
    api.catalog.remove('figma');
    const { version, approvedConnectorIds } = (await get('/policy'))
      .body as Policy;

    const unchanged = await post({
      basedOnVersion: version,
      approvedConnectorIds,
    });
    const changed = await post({
      basedOnVersion: version,
      approvedConnectorIds: [...approvedConnectorIds, 'notion'],
    });

    expect(unchanged.status).toBe(422);
    expect(changed.status).toBe(201);
    expect(changed.body).toMatchObject({
      version: 2,
      approvedConnectorIds: ['notion', 'slack'],
    });
    expect((await get('/history')).body).toMatchObject([
      {
        version: 2,
        approved: [{ id: 'notion', name: 'Notion' }],
        blocked: [{ id: 'figma', name: 'figma' }],
      },
      { version: 1 },
    ]);
  });

  it('accepts 1000 connector ids', async () => {
    const response = await post({
      basedOnVersion: 0,
      approvedConnectorIds: Array(1000).fill('slack'),
    });

    expect(response.status).toBe(201);
  });

  const valid = { basedOnVersion: 0, approvedConnectorIds: ['slack'] };

  it.each([
    ['no basedOnVersion', { ...valid, basedOnVersion: undefined }],
    ['a negative basedOnVersion', { ...valid, basedOnVersion: -1 }],
    ['a fractional basedOnVersion', { ...valid, basedOnVersion: 0.5 }],
    ['a string basedOnVersion', { ...valid, basedOnVersion: '0' }],
    ['no approvedConnectorIds', { ...valid, approvedConnectorIds: undefined }],
    ['ids that are not a list', { ...valid, approvedConnectorIds: 'slack' }],
    ['an id that is not a string', { ...valid, approvedConnectorIds: [42] }],
    [
      'more than 1000 ids',
      { ...valid, approvedConnectorIds: Array(1001).fill('slack') },
    ],
    ['an extra field', { ...valid, publishedBy: 'eve@example.test' }],
  ])('answers 400 to %s', async (_case, body) => {
    const response = await post(body);

    expect(response.status).toBe(400);
  });
});
