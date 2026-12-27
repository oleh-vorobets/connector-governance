import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsInt, IsString, Min } from 'class-validator';

const MAX_CONNECTORS = 1000;

export class PublishPolicyDto {
  @ApiProperty({ type: 'integer', minimum: 0 })
  @IsInt()
  @Min(0)
  basedOnVersion: number;

  @ApiProperty({
    type: [String],
    maxItems: MAX_CONNECTORS,
    description: 'The whole new set',
  })
  @IsArray()
  @ArrayMaxSize(MAX_CONNECTORS)
  @IsString({ each: true })
  approvedConnectorIds: string[];
}
