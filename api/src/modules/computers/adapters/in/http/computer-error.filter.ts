import {
  type ArgumentsHost,
  Catch,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import {
  ComputerNotFoundError,
  UnknownCredentialError,
  WrongEnrollmentKeyError,
} from '../../../domain/computer-errors.js';

@Catch(ComputerNotFoundError, UnknownCredentialError, WrongEnrollmentKeyError)
export class ComputerErrorFilter extends BaseExceptionFilter {
  override catch(error: Error, host: ArgumentsHost): void {
    const answer =
      error instanceof ComputerNotFoundError
        ? new NotFoundException(error.message)
        : new UnauthorizedException(error.message);
    super.catch(answer, host);
  }
}
