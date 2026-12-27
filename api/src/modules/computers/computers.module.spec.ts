import request from 'supertest';
import {
  type ComputersApp,
  enrollment,
  startComputersApp,
  stopComputersApp,
} from '../../../test/computers/start-computers-app.js';

const keyOf31 = 'k'.repeat(31);
const keyOf32 = 'k'.repeat(32);

describe('ENROLLMENT_KEY', () => {
  let started: ComputersApp | undefined;

  afterEach(async () => {
    await stopComputersApp(started);
    started = undefined;
  });

  async function startWith(key: string | undefined): Promise<ComputersApp> {
    started = await startComputersApp({ ENROLLMENT_KEY: key });
    return started;
  }

  it.each([
    ['missing', undefined],
    ['empty', ''],
  ])('stops the API from starting when it is %s', async (_case, key) => {
    await expect(startWith(key)).rejects.toThrow(/ENROLLMENT_KEY/);
  });

  it('stops the API from starting with 31 characters, without showing them', async () => {
    const failure = await startWith(keyOf31).then(
      () => 'the API started',
      String,
    );

    expect(failure).toContain('ENROLLMENT_KEY');
    expect(failure).not.toContain(keyOf31);
  });

  it('lets computers enroll with exactly 32 characters', async () => {
    const { server } = await startWith(keyOf32);

    const response = await request(server)
      .post('/agent/enroll')
      .send({ ...enrollment, enrollmentKey: keyOf32 });

    expect(response.status).toBe(201);
  });
});
