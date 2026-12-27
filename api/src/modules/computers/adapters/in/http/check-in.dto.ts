import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsString,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  CHECK_IN_FAILURES,
  type CheckInFailure,
} from '../../../domain/computer.js';
import { SingleLine } from './single-line.decorator.js';

const MAX_VERSION = 2 ** 31 - 1;
const DIGEST = /^[0-9a-f]{64}$/;
// Years that PostgreSQL and Date both hold, always with a zone.
const TIME_WITH_ZONE =
  /^(19|[2-8]\d)\d\d-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,9})?(Z|[+-]\d\d:\d\d)$/;

/** Lets null through but not a missing field, unlike @IsOptional. */
const UnlessNull = () => ValidateIf((_, value) => value !== null);

export class CheckInDto {
  @SingleLine(32)
  agentVersion: string;

  @SingleLine(255)
  name: string;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: MAX_VERSION,
    nullable: true,
  })
  @UnlessNull()
  @IsInt()
  @Min(0)
  @Max(MAX_VERSION)
  appliedVersion: number | null;

  @ApiProperty({
    type: String,
    pattern: DIGEST.source,
    nullable: true,
    description: 'The digest that came with the applied policy',
  })
  @UnlessNull()
  @IsString()
  @Matches(DIGEST)
  appliedDigest: string | null;

  @ApiProperty({ type: String, enum: CHECK_IN_FAILURES, nullable: true })
  @UnlessNull()
  @IsIn(CHECK_IN_FAILURES)
  failure: CheckInFailure | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  @UnlessNull()
  @Matches(TIME_WITH_ZONE)
  @IsISO8601({ strict: true })
  restoredAt: string | null;
}
