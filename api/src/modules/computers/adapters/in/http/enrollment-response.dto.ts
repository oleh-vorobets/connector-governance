import { ApiProperty } from '@nestjs/swagger';

export class EnrollmentResponseDto {
  @ApiProperty({ format: 'uuid' })
  computerId: string;

  @ApiProperty({ description: 'Shown once' })
  credential: string;
}
