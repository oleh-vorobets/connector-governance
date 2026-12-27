import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  COMPUTER_STATUSES,
  type ComputerStatus,
} from '../../../domain/computer-status.js';

/** A form with nothing chosen sends `?status=&search=`. */
const EmptyIsMissing = () =>
  Transform(({ value }: { value: unknown }) =>
    value === '' ? undefined : value,
  );

export class ListComputersQuery {
  @ApiPropertyOptional({ enum: COMPUTER_STATUSES })
  @EmptyIsMissing()
  @IsOptional()
  @IsIn(COMPUTER_STATUSES)
  status?: ComputerStatus;

  @ApiPropertyOptional({ maxLength: 255 })
  @EmptyIsMissing()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;
}
