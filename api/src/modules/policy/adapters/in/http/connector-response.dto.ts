import { ApiProperty } from '@nestjs/swagger';

export class ConnectorResponseDto {
  @ApiProperty({ example: 'slack' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  publisher: string;

  @ApiProperty()
  category: string;

  @ApiProperty()
  summary: string;

  @ApiProperty({ example: 'https://mcp.slack.com/mcp' })
  address: string;

  @ApiProperty()
  approved: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  changedAt: Date | null;
}
