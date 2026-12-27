import { ApiProperty } from '@nestjs/swagger';

export class ChangedConnectorDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ description: 'The name when this version was published' })
  name: string;
}

export class HistoryEntryResponseDto {
  @ApiProperty({ type: 'integer' })
  version: number;

  @ApiProperty({ type: String, format: 'date-time' })
  publishedAt: Date;

  @ApiProperty()
  publishedBy: string;

  @ApiProperty({ type: [ChangedConnectorDto] })
  approved: ChangedConnectorDto[];

  @ApiProperty({ type: [ChangedConnectorDto] })
  blocked: ChangedConnectorDto[];
}
