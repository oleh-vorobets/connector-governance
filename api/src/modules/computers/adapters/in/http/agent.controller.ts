import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../../../../auth/index.js';
import type { AuthenticatedComputer } from '../../../application/ports/computer-repository.js';
import { CheckIn } from '../../../application/use-cases/check-in.js';
import { EnrollComputer } from '../../../application/use-cases/enroll-computer.js';
import { WrongEnrollmentKeyError } from '../../../domain/computer-errors.js';
import { AgentRateLimits } from './agent-rate-limits.js';
import { CheckInResponseDto } from './check-in-response.dto.js';
import { CheckInDto } from './check-in.dto.js';
import { ComputerCredentialGuard } from './computer-credential.guard.js';
import { ComputerErrorFilter } from './computer-error.filter.js';
import { CurrentComputer } from './current-computer.decorator.js';
import { EnrollDto } from './enroll.dto.js';
import { EnrollmentResponseDto } from './enrollment-response.dto.js';

@Public()
@SkipThrottle()
@Controller('agent')
@UseFilters(ComputerErrorFilter)
@ApiBadRequestResponse({ description: 'The body has the wrong shape' })
@ApiTooManyRequestsResponse({ description: 'Too many requests' })
export class AgentController {
  constructor(
    private readonly enrollComputer: EnrollComputer,
    private readonly checkInComputer: CheckIn,
    private readonly limits: AgentRateLimits,
  ) {}

  @Post('enroll')
  @ApiCreatedResponse({ type: EnrollmentResponseDto })
  @ApiUnauthorizedResponse({ description: 'Wrong enrollment key' })
  async enroll(
    @Body() body: EnrollDto,
    @Ip() address: string,
  ): Promise<EnrollmentResponseDto> {
    try {
      return await this.enrollComputer.execute(body);
    } catch (error) {
      if (error instanceof WrongEnrollmentKeyError) {
        await this.limits.countRefusedEnrollment(address);
      }
      throw error;
    }
  }

  @Post('check-in')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ComputerCredentialGuard)
  @ApiOkResponse({ type: CheckInResponseDto })
  @ApiUnauthorizedResponse({ description: 'Unknown credential' })
  checkIn(
    @CurrentComputer() computer: AuthenticatedComputer,
    @Body() { restoredAt, ...report }: CheckInDto,
  ): Promise<CheckInResponseDto> {
    return this.checkInComputer.execute(computer, {
      ...report,
      restoredAt: restoredAt === null ? null : new Date(restoredAt),
    });
  }
}
