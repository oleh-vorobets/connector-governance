import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Query,
  UseFilters,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ListComputers } from '../../../application/use-cases/list-computers.js';
import { RemoveComputer } from '../../../application/use-cases/remove-computer.js';
import { ComputerErrorFilter } from './computer-error.filter.js';
import { ComputersResponseDto } from './computers-response.dto.js';
import { ListComputersQuery } from './list-computers.query.js';

@Controller('computers')
@UseFilters(ComputerErrorFilter)
@ApiUnauthorizedResponse({ description: 'Not signed in' })
export class ComputersController {
  constructor(
    private readonly listComputers: ListComputers,
    private readonly removeComputer: RemoveComputer,
  ) {}

  @Get()
  @ApiOkResponse({ type: ComputersResponseDto })
  @ApiBadRequestResponse({ description: 'Unknown filter' })
  list(@Query() query: ListComputersQuery): Promise<ComputersResponseDto> {
    return this.listComputers.execute(query);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Removed' })
  @ApiNotFoundResponse({ description: 'No such computer' })
  async remove(
    @Param(
      'id',
      new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND }),
    )
    id: string,
  ): Promise<void> {
    await this.removeComputer.execute(id);
  }
}
