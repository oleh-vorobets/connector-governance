import request from 'supertest';
import {
  addComputer,
  buildComputer,
} from '../../../../../../test/computers/computer-ports.js';
import {
  type ComputersApp,
  issueAdministratorToken,
  report,
  startComputersApp,
  stopComputersApp,
} from '../../../../../../test/computers/start-computers-app.js';

describe('the credential of POST /agent/check-in', () => {
  let started: ComputersApp | undefined;
  let api: ComputersApp;
  let credential: string;

  beforeEach(async () => {
    started = api = await startComputersApp();
    credential = await addComputer(api);
  });

  afterEach(async () => {
    await stopComputersApp(started);
    started = undefined;
  });

  async function checkIn(authorization?: string): Promise<number> {
    const pending = request(api.server).post('/agent/check-in');
    if (authorization !== undefined) {
      void pending.set('Authorization', authorization);
    }
    return (await pending.send(report)).status;
  }

  it('is required', async () => {
    expect(await checkIn()).toBe(401);
  });

  it.each([
    ['an empty one', () => 'Bearer '],
    ['one under another scheme', () => `Basic ${credential}`],
    ['one with more after it', () => `Bearer ${credential} more`],
    ['an unknown one', () => `Bearer ${'A'.repeat(43)}`],
  ])('is refused with 401 when it is %s', async (_case, authorization) => {
    expect(await checkIn(authorization())).toBe(401);
  });

  it('cannot be the token of an administrator', async () => {
    expect(await checkIn(`Bearer ${await issueAdministratorToken()}`)).toBe(
      401,
    );
  });

  it('stops working when enrolling again replaces it', async () => {
    const replacement = await addComputer(api);

    expect(await checkIn(`Bearer ${credential}`)).toBe(401);
    expect(await checkIn(`Bearer ${replacement}`)).toBe(200);
  });

  it('is refused with 401 when enrolling again replaces it during the check-in', async () => {
    const { computers } = api;
    const update = computers.update.bind(computers);
    vi.spyOn(computers, 'update').mockImplementationOnce(
      async (computer, change) => {
        await addComputer(api);
        return update(computer, change);
      },
    );

    expect(await checkIn(`Bearer ${credential}`)).toBe(401);
    await expect(computers.findAll()).resolves.toEqual([buildComputer()]);
  });

  it('stops working when the computer is removed', async () => {
    expect(await checkIn(`Bearer ${credential}`)).toBe(200);

    await api.computers.remove('computer-1');

    expect(await checkIn(`Bearer ${credential}`)).toBe(401);
  });
});
