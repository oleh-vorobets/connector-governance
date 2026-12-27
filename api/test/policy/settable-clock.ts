import { Clock } from '../../src/modules/policy/application/ports/clock.js';

export class SettableClock extends Clock {
  private current = new Date('2026-03-01T09:00:00.000Z');

  now(): Date {
    return new Date(this.current);
  }

  set(time: string): void {
    this.current = new Date(time);
  }
}
