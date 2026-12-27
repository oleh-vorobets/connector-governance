import { Injectable } from '@nestjs/common';
import { minutes, ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { normalizeEmail } from '../../../domain/email.js';

/** Counts sign-in attempts per client address and email, on top of the general limit. */
@Injectable()
export class LoginLimitGuard extends ThrottlerGuard {
  override async onModuleInit(): Promise<void> {
    await super.onModuleInit();
    this.throttlers = [{ name: 'login', limit: 10, ttl: minutes(1) }];
  }

  protected override async getTracker(request: Request): Promise<string> {
    const address = await super.getTracker(request);
    // Guards run before validation, so the body can still have any shape.
    const { email } = (request.body ?? {}) as { email?: unknown };
    const normalized = typeof email === 'string' ? normalizeEmail(email) : null;
    return `${address} ${normalized ?? ''}`;
  }
}
