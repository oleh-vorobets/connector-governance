import request from 'supertest';
import { addComputer } from '../../../../../../test/computers/computer-ports.js';
import {
  type ComputersApp,
  enrollment,
  issueAdministratorToken,
  report,
  startComputersApp,
  stopComputersApp,
} from '../../../../../../test/computers/start-computers-app.js';

const office = '203.0.113.1';
const elsewhere = '203.0.113.2';
const wrongKey = 'wrong-enrollment-key-for-tests-only-0123';

describe('rate limits with RATE_LIMIT=5', () => {
  let started: ComputersApp | undefined;
  let api: ComputersApp;

  beforeEach(async () => {
    started = api = await startComputersApp({ RATE_LIMIT: '5' });
  });

  afterEach(async () => {
    await stopComputersApp(started);
    started = undefined;
  });

  async function checkIn(credential: string, address: string): Promise<number> {
    const response = await request(api.server)
      .post('/agent/check-in')
      .set('X-Forwarded-For', address)
      .set('Authorization', `Bearer ${credential}`)
      .send(report);
    return response.status;
  }

  async function enroll(
    address: string,
    key = enrollment.enrollmentKey,
  ): Promise<number> {
    const response = await request(api.server)
      .post('/agent/enroll')
      .set('X-Forwarded-For', address)
      .send({ ...enrollment, enrollmentKey: key });
    return response.status;
  }

  /** Sends the requests 50 at a time and returns the distinct statuses. */
  async function statusesOf(
    count: number,
    send: () => Promise<number>,
  ): Promise<number[]> {
    const statuses = new Set<number>();
    for (let sent = 0; sent < count; sent += 50) {
      const batch = Array.from({ length: Math.min(50, count - sent) }, send);
      for (const status of await Promise.all(batch)) statuses.add(status);
    }
    return [...statuses];
  }

  it('allows each computer 30 check-ins a minute, wherever it is', async () => {
    const busy = await addComputer(api, { id: 'computer-1' });
    const other = await addComputer(api, { id: 'computer-2' });

    expect(await statusesOf(30, () => checkIn(busy, office))).toEqual([200]);

    expect(await checkIn(busy, office)).toBe(429);
    expect(await checkIn(busy, elsewhere)).toBe(429);
    expect(await checkIn(other, office)).toBe(200);
  });

  it('does not limit enrollments with the right key', async () => {
    expect(await statusesOf(650, () => enroll(office))).toEqual([201]);
  }, 30_000);

  it('allows each address 600 wrong enrollment keys a minute without blocking the right one', async () => {
    const guess = () => enroll(office, wrongKey);

    expect(await statusesOf(600, guess)).toEqual([401]);

    expect(await guess()).toBe(429);
    expect(await enroll(office)).toBe(201);
    expect(await enroll(elsewhere, wrongKey)).toBe(401);
  }, 30_000);

  it('allows each address 600 unknown credentials a minute without blocking known ones', async () => {
    const known = await addComputer(api);
    const guess = () => checkIn('A'.repeat(43), office);

    expect(await statusesOf(600, guess)).toEqual([401]);

    expect(await guess()).toBe(429);
    expect(await checkIn(known, office)).toBe(200);
    expect(await checkIn('A'.repeat(43), elsewhere)).toBe(401);
  }, 30_000);

  it('holds GET /computers to the general limit', async () => {
    const token = await issueAdministratorToken();
    const list = async () => {
      const response = await request(api.server)
        .get('/computers')
        .set('Authorization', `Bearer ${token}`);
      return response.status;
    };

    expect(await statusesOf(5, list)).toEqual([200]);
    expect(await list()).toBe(429);
  });
});
