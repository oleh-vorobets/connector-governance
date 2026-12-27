import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticateAdministrator } from '../../../application/use-cases/authenticate-administrator.js';
import { NotAuthenticatedError } from '../../../domain/auth-errors.js';
import type { AuthenticatedRequest } from './current-administrator.decorator.js';
import { IS_PUBLIC } from './public.decorator.js';

const BEARER = /^Bearer (\S+)$/i;

@Injectable()
export class AdministratorGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authenticate: AuthenticateAdministrator,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_PUBLIC,
      [context.getHandler(), context.getClass()],
    );
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = BEARER.exec(request.headers.authorization ?? '')?.[1] ?? '';
    try {
      request.administrator = await this.authenticate.execute(token);
    } catch (error) {
      // Exception filters of the auth controller do not cover other modules.
      if (error instanceof NotAuthenticatedError) {
        throw new UnauthorizedException(error.message);
      }
      throw error;
    }
    return true;
  }
}
