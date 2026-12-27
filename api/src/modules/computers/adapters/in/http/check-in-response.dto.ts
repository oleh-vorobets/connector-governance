import { ApiProperty } from '@nestjs/swagger';

export class PolicyFileDto {
  @ApiProperty({ example: 'requirements.toml' })
  path: string;

  @ApiProperty()
  contents: string;
}

export class PolicyDeliveryDto {
  @ApiProperty({ type: 'integer' })
  version: number;

  @ApiProperty({ description: 'SHA-256 of the files, in lowercase hex' })
  digest: string;

  @ApiProperty({ type: [PolicyFileDto] })
  files: PolicyFileDto[];
}

export class CheckInResponseDto {
  @ApiProperty({
    type: PolicyDeliveryDto,
    nullable: true,
    description: 'Null when the computer already has the current files',
  })
  policy: PolicyDeliveryDto | null;

  @ApiProperty({ type: 'integer' })
  checkInSeconds: number;
}
