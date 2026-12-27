import {
  type ArgumentsHost,
  Catch,
  UnauthorizedException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import {
  InvalidCredentialsError,
  InvalidSessionError,
  NotAuthenticatedError,
} from '../../../domain/auth-errors.js';

@Catch(InvalidCredentialsError, InvalidSessionError, NotAuthenticatedError)
export class AuthErrorFilter extends BaseExceptionFilter {
  override catch(error: Error, host: ArgumentsHost): void {
    super.catch(new UnauthorizedException(error.message), host);
  }
}
