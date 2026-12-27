import { Clock } from '../../src/modules/computers/application/ports/clock.js';

export class FakeClock extends Clock {
  private current: string;

  constructor(now: string) {
    super();
    this.current = now;
  }

  now(): Date {
    return new Date(this.current);
  }

  set(now: string): void {
    this.current = now;
  }
}
