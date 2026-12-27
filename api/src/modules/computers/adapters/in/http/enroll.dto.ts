import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Matches } from 'class-validator';
import { type Platform, PLATFORMS } from '../../../domain/computer.js';
import { SingleLine } from './single-line.decorator.js';

const MACHINE_ID = /^[0-9a-f]{64}$/;

export class EnrollDto {
  @ApiProperty()
  @IsString()
  enrollmentKey: string;

  @ApiProperty({ pattern: MACHINE_ID.source })
  @Matches(MACHINE_ID)
  machineId: string;

  @SingleLine(255)
  name: string;

  @ApiProperty({ enum: PLATFORMS })
  @IsIn(PLATFORMS)
  platform: Platform;

  @SingleLine(32)
  agentVersion: string;
}
