import {
  type ArgumentsHost,
  Catch,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import {
  NothingToPublishError,
  PolicyVersionConflictError,
  UnknownConnectorError,
} from '../../../domain/policy-errors.js';

@Catch(PolicyVersionConflictError, UnknownConnectorError, NothingToPublishError)
export class PolicyErrorFilter extends BaseExceptionFilter {
  override catch(error: Error, host: ArgumentsHost): void {
    const answer =
      error instanceof PolicyVersionConflictError
        ? new ConflictException(error.message)
        : new UnprocessableEntityException(error.message);
    super.catch(answer, host);
  }
}
