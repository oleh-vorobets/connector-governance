import { ApiProperty } from '@nestjs/swagger';
import {
  COMPUTER_STATUSES,
  type ComputerStatus,
} from '../../../domain/computer-status.js';
import { type Platform, PLATFORMS } from '../../../domain/computer.js';

const NULLABLE_TIME = {
  type: String,
  format: 'date-time',
  nullable: true,
} as const;

export class ComputerDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: PLATFORMS })
  platform: Platform;

  @ApiProperty()
  agentVersion: string;

  @ApiProperty({ enum: COMPUTER_STATUSES })
  status: ComputerStatus;

  @ApiProperty({ type: 'integer', nullable: true })
  appliedVersion: number | null;

  @ApiProperty(NULLABLE_TIME)
  confirmedAt: Date | null;

  @ApiProperty(NULLABLE_TIME)
  lastCheckInAt: Date | null;

  @ApiProperty({ type: String, format: 'date-time' })
  enrolledAt: Date;

  @ApiProperty(NULLABLE_TIME)
  restoredAt: Date | null;
}

export class ComputerCountsDto {
  @ApiProperty({ type: 'integer' })
  confirmed: number;

  @ApiProperty({ type: 'integer' })
  outstanding: number;

  @ApiProperty({ type: 'integer' })
  failed: number;

  @ApiProperty({ type: 'integer' })
  silent: number;
}

export class ComputersResponseDto {
  @ApiProperty({ type: 'integer' })
  policyVersion: number;

  @ApiProperty({ description: 'Over all computers, whatever the filter' })
  counts: ComputerCountsDto;

  @ApiProperty({ type: [ComputerDto] })
  items: ComputerDto[];
}
