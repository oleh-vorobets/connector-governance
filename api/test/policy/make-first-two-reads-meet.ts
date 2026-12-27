import type { PolicyRepository } from '../../src/modules/policy/application/ports/policy-repository.js';

/** Holds the first read until a second one arrives, so neither sees a save. */
export function makeFirstTwoReadsMeet(policies: PolicyRepository): void {
  const read = policies.findCurrent.bind(policies);
  let release: () => void;
  const bothRead = new Promise<void>((resolve) => {
    release = resolve;
  });
  let reads = 0;
  vi.spyOn(policies, 'findCurrent').mockImplementation(async () => {
    const policy = await read();
    reads += 1;
    if (reads === 2) release();
    await bothRead;
    return policy;
  });
}
