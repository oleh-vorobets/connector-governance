import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedComputer } from '../../../application/ports/computer-repository.js';

export interface ComputerRequest extends Request {
  computer?: AuthenticatedComputer;
}

/** The computer whose credential the request carries. Needs ComputerCredentialGuard. */
export const CurrentComputer = createParamDecorator(
  (_: unknown, context: ExecutionContext): AuthenticatedComputer => {
    const { computer } = context.switchToHttp().getRequest<ComputerRequest>();
    if (!computer) {
      throw new Error('@CurrentComputer() needs ComputerCredentialGuard');
    }
    return computer;
  },
);
