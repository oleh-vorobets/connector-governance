import { ApiProperty } from '@nestjs/swagger';

export class AdministratorResponseDto {
  @ApiProperty()
  email: string;
}
