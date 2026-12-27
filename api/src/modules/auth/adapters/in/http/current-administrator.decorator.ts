import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

export interface AuthenticatedAdministrator {
  id: string;
}

export interface AuthenticatedRequest extends Request {
  administrator?: AuthenticatedAdministrator;
}

/** The administrator who sent the request. Not available on a public route. */
export const CurrentAdministrator = createParamDecorator(
  (_: unknown, context: ExecutionContext): AuthenticatedAdministrator => {
    const { administrator } = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    if (!administrator) {
      throw new Error('@CurrentAdministrator() is used on a public route');
    }
    return administrator;
  },
);
